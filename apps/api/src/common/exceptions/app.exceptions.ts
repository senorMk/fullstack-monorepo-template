import { HttpException } from '@nestjs/common';

export class UnprocessableException extends HttpException {
  constructor(message: string) {
    super({ statusCode: 422, error: 'UNPROCESSABLE', message }, 422);
  }
}
