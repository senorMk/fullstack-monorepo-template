import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  private fmt(u: { id: string; email: string; displayName: string | null; createdAt: Date; updatedAt: Date }) {
    return { id: u.id, email: u.email, displayName: u.displayName, createdAt: u.createdAt.toISOString(), updatedAt: u.updatedAt.toISOString() };
  }

  async getMe(userId: string) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return this.fmt(u);
  }

  async updateMe(userId: string, dto: UpdateProfileDto) {
    const u = await this.prisma.user.update({ where: { id: userId }, data: { displayName: dto.displayName } });
    return this.fmt(u);
  }
}
