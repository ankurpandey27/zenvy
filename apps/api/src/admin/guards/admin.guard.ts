import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { JwtUser } from '../../common/decorators/current-user.decorator';

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user?: JwtUser }>();
    const role = request.user?.role;
    const allowed =
      role === 'super_admin' || role === 'moderator' || role === 'ops_analyst';
    if (!allowed) throw new ForbiddenException('Admin role required');
    return true;
  }
}
