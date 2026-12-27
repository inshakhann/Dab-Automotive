// Messages passed here are written for users, so the error handler may show them.
function httpError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode, expose: true });
}
module.exports = { httpError };
