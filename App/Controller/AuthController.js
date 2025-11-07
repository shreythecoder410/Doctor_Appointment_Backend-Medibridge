const jwt = require("jsonwebtoken");
const adminModel = require("../Model/UserModel");
const doctorModel = require("../Model/DoctorModel")
const patientModel = require("../Model/UserModel")
const { adminAccessToken,doctorAccessToken,patientAccessToken } = require("../Utils/tokenUtils");

exports.refreshAdminToken = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;
    if (!token) return res.status(401).json({ message: "No refresh token" });

    const decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
    const admin = await adminModel.findById(decoded._id);

    if (!admin || admin.role !== "admin") {
      return res.status(403).json({ message: "Invalid token" });
    }

    const newAccessToken = adminAccessToken({
      id: admin._id,
      name: admin.name,
      email: admin.email,
      role: admin.role
    });

    res.cookie("token", newAccessToken, { httpOnly: true, maxAge: 10 * 60 * 1000 });
    res.json({ message: "Admin token refreshed" });

  } catch (err) {
    console.error("Refresh error:", err);
    res.status(403).json({ message: "Invalid or expired refresh token" });
  }
};



exports.refreshDoctorToken = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;
    if (!token) return res.status(401).json({ message: "No refresh token" });

    const decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
    const doctor = await doctorModel.findById(decoded._id);

    if (!doctor || doctor.role !== "doctor")
      return res.status(403).json({ message: "Invalid token" });

    const newAccessToken = doctorAccessToken({
      id: doctor._id,
      name: doctor.name,
      email: doctor.email,
      role: doctor.role
    });

    res.cookie("token", newAccessToken, { httpOnly: true, maxAge: 10 * 60 * 1000 });
    res.json({ message: "Doctor token refreshed" });

  } catch (err) {
    console.error("Refresh error:", err);
    res.status(403).json({ message: "Invalid or expired refresh token" });
  }
};



exports.refreshPatientToken = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;
    if (!token) return res.status(401).json({ message: "No refresh token" });



    console.log("Refresh token from cookie:", token);
    console.log("REFRESH_TOKEN_SECRET from env:", process.env.REFRESH_TOKEN_SECRET);
    
    const decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
    const patient = await patientModel.findById(decoded._id);

    if (!patient || patient.role !== "patient")
      return res.status(403).json({ message: "Invalid token" });

    const newAccessToken = patientAccessToken({
      _id: patient._id,
      name: patient.name,
      email: patient.email,
      role: patient.role
    });

    res.cookie("token", newAccessToken, {
      httpOnly: true,
      maxAge: 10 * 60 * 1000, // 10 minutes
    });

    res.json({ message: "Patient token refreshed" });

  } catch (err) {
    console.error("Patient Refresh Error:", err);
    res.status(403).json({ message: "Invalid or expired refresh token" });
  }
};
