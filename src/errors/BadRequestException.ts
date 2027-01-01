import { BaseException } from './BaseException.js';

export class BadRequestException extends BaseException {
  public statusCode = 400;

  constructor(message = 'Bad request') {
    super(400, message);
    this.name = 'BadRequestException';
    Object.setPrototypeOf(this, BadRequestException.prototype);
  }
}
