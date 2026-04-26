import { Body, Controller, Get, Patch, UseGuards, Version } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ProfileService } from './profile.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';

@ApiTags('profile')
@Controller('profile')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get('me') @Version('1')
  getMe(@CurrentUser() u: CurrentUserPayload) { return this.profile.getMe(u.id); }

  @Patch('me') @Version('1')
  updateMe(@CurrentUser() u: CurrentUserPayload, @Body() dto: UpdateProfileDto) {
    return this.profile.updateMe(u.id, dto);
  }
}
