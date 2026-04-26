import { Body, Controller, HttpCode, Post, UseGuards, Version } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { SignupDto } from './dto/signup.dto';
import { SigninDto } from './dto/signin.dto';
import { RefreshDto } from './dto/refresh.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ConfirmEmailDto } from './dto/confirm-email.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('signup') @Version('1')
  signup(@Body() dto: SignupDto) { return this.auth.signup(dto); }

  @Post('signin') @Version('1') @HttpCode(200)
  signin(@Body() dto: SigninDto) { return this.auth.signin(dto); }

  @Post('signout') @Version('1') @HttpCode(204)
  @UseGuards(JwtAuthGuard) @ApiBearerAuth()
  signout(@CurrentUser() user: CurrentUserPayload) { return this.auth.signout(user.id); }

  @Post('refresh') @Version('1') @HttpCode(200)
  refresh(@Body() dto: RefreshDto) { return this.auth.refresh(dto.refreshToken); }

  @Post('forgot-password') @Version('1') @HttpCode(204)
  forgotPassword(@Body() dto: ForgotPasswordDto) { return this.auth.forgotPassword(dto.email); }

  @Post('reset-password') @Version('1') @HttpCode(204)
  resetPassword(@Body() dto: ResetPasswordDto) { return this.auth.resetPassword(dto); }

  @Post('confirm-email') @Version('1') @HttpCode(200)
  confirmEmail(@Body() dto: ConfirmEmailDto) { return this.auth.confirmEmail(dto); }
}
