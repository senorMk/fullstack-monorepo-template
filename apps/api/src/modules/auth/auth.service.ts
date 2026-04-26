import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../../email/email.service';
import { UnprocessableException } from '../../common/exceptions/app.exceptions';
import { SignupDto } from './dto/signup.dto';
import { SigninDto } from './dto/signin.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ConfirmEmailDto } from './dto/confirm-email.dto';

function sha256(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function addDays(d: number) {
  const date = new Date();
  date.setDate(date.getDate() + d);
  return date;
}

function addHours(h: number) {
  const date = new Date();
  date.setHours(date.getHours() + h);
  return date;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly email: EmailService,
  ) {}

  private formatUser(user: { id: string; email: string; displayName: string | null; createdAt: Date; updatedAt: Date }) {
    return { id: user.id, email: user.email, displayName: user.displayName, createdAt: user.createdAt.toISOString(), updatedAt: user.updatedAt.toISOString() };
  }

  private issueAccessToken(userId: string, email: string) {
    return this.jwt.sign({ sub: userId, email });
  }

  private async issueRefreshToken(userId: string) {
    const plain = randomUUID();
    const tokenHash = sha256(plain);
    const expiresAt = addDays(30);
    await this.prisma.refreshToken.create({ data: { userId, tokenHash, expiresAt } });
    return { token: plain, expiresAt };
  }

  private accessTokenExpiresAt() {
    const mins = parseInt(this.config.get('JWT_ACCESS_EXPIRES_IN', '15m').replace('m', ''), 10);
    const d = new Date();
    d.setMinutes(d.getMinutes() + (isNaN(mins) ? 15 : mins));
    return d.toISOString();
  }

  async signup(dto: SignupDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already registered');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: { email: dto.email, passwordHash, displayName: dto.displayName ?? null },
    });

    const confirmToken = randomUUID();
    await this.prisma.emailConfirmationToken.create({
      data: { userId: user.id, tokenHash: sha256(confirmToken), expiresAt: addHours(24) },
    });
    this.email.sendEmailConfirmation(user.email, confirmToken);

    return {
      user: this.formatUser(user),
      accessToken: null,
      refreshToken: null,
      expiresAt: null,
      requiresEmailConfirmation: true,
    };
  }

  async signin(dto: SigninDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    if (!user.emailVerifiedAt) throw new ForbiddenException('Email not confirmed');

    const accessToken = this.issueAccessToken(user.id, user.email);
    const { token: refreshToken } = await this.issueRefreshToken(user.id);

    return {
      user: this.formatUser(user),
      accessToken,
      refreshToken,
      expiresAt: this.accessTokenExpiresAt(),
      requiresEmailConfirmation: false,
    };
  }

  async signout(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async refresh(refreshToken: string) {
    const tokenHash = sha256(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expired or revoked');
    }

    await this.prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: stored.userId } });
    const accessToken = this.issueAccessToken(user.id, user.email);
    const { token: newRefreshToken } = await this.issueRefreshToken(user.id);

    return {
      accessToken,
      refreshToken: newRefreshToken,
      expiresAt: this.accessTokenExpiresAt(),
    };
  }

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;

    const token = randomUUID();
    await this.prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: sha256(token), expiresAt: addHours(1) },
    });
    this.email.sendPasswordReset(email, token);
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = sha256(dto.token);
    const stored = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash } });

    if (!stored || stored.usedAt || stored.expiresAt < new Date()) {
      throw new UnprocessableException('Token expired or already used');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({ where: { id: stored.userId }, data: { passwordHash } });
    await this.prisma.passwordResetToken.update({ where: { id: stored.id }, data: { usedAt: new Date() } });
  }

  async confirmEmail(dto: ConfirmEmailDto) {
    const tokenHash = sha256(dto.token);
    const stored = await this.prisma.emailConfirmationToken.findUnique({ where: { tokenHash } });

    if (!stored || stored.usedAt || stored.expiresAt < new Date()) {
      throw new UnprocessableException('Token expired or already used');
    }

    const user = await this.prisma.user.update({
      where: { id: stored.userId },
      data: { emailVerifiedAt: new Date() },
    });
    await this.prisma.emailConfirmationToken.update({ where: { id: stored.id }, data: { usedAt: new Date() } });

    const accessToken = this.issueAccessToken(user.id, user.email);
    const { token: refreshToken } = await this.issueRefreshToken(user.id);

    return {
      user: this.formatUser(user),
      accessToken,
      refreshToken,
      expiresAt: this.accessTokenExpiresAt(),
    };
  }
}
