const status_code = require("../Helper/http_status_code");
const jwt = require("jsonwebtoken");

const PatientAuthentication = async (req, res, next) => {
  const token =
    req.cookies?.token ||
    req.body?.token ||
    req.query?.token ||
    req.headers['access_it'] ||
    (req.headers.authorization && req.headers.authorization.split(" ")[1]);

  if (!token) {
    return res.status(status_code.forbidden).json({
      Message: "Invalid Token"
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.Patient_Secret_Key);

    if (decoded.role !== 'patient') {
      return res.status(status_code.unauthorized).json({
        Message: "Sorry! only patient can access this page...."
      });
    }

    req.user = decoded;
    next();
  } catch (error) {
    return res.status(status_code.internalServerError).json({
      Message: "Error occurred....",
      Error: error.message
    });
  }
};

module.exports = PatientAuthentication;
