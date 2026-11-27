/** An error whose message may be shown to the visitor. */
export class HttpError extends Error {
  constructor(status, body) {
    super(body.message ?? body.error ?? "Request failed");
    this.status = status;
    this.body = body;
  }
}
