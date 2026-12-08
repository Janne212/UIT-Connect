export class ApiError extends Error {
  constructor(
    message: string,
    /** Tên ô nhập bị lỗi (để hiện lỗi đúng chỗ) */
    public field?: string,
  ) {
    super(message)
  }
}
