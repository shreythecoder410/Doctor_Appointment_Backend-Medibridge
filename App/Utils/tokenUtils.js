// const jwt = require("jsonwebtoken");
// const adminaccess = [];
// const patientaccess = [];
// const doctoraccess = [];
// exports.adminAccessToken = (user)=>{
// return jwt.sign(user,process.env.Admin_Secret_key,{expiresIn:"10m"});
// }

// exports.adminrefreshtoken = (user)=>{
//    const token= jwt.sign(user,process.env.REFRESH_TOKEN_SECRET,{expiresIn:"7d"})
//     adminaccess.push(token);
//     return token;
// }

// exports.doctorAccessToken = (user)=>{
// return jwt.sign(user,process.env.Doctor_Secret_key,{expiresIn:"10m"});
// }

// exports.doctorrefreshtoken = (user)=>{
//    const token= jwt.sign(user,process.env.REFRESH_TOKEN_SECRET,{expiresIn:"7d"})
//     doctoraccess.push(token);
//     return token;
// }
// exports.patientAccessToken = (user)=>{
// return jwt.sign(user,process.env.Patient_Secret_Key,{expiresIn:"10m"});
// }

// exports.patientrefreshtoken = (user)=>{
//    const token= jwt.sign(user,process.env.REFRESH_TOKEN_SECRET,{expiresIn:"7d"})
//     patientaccess.push(token);
//     return token;
// }
// //{patientAccessToken,patientrefreshtoke}

// module.exports = {doctoraccess,patientaccess,adminaccess};





const jwt = require("jsonwebtoken");

// Admin Tokens
exports.adminAccessToken = (user) =>
  jwt.sign(user, process.env.Admin_Secret_key, { expiresIn: "10m" });

exports.adminRefreshToken = (user) =>
  jwt.sign({ _id: user._id }, process.env.REFRESH_TOKEN_SECRET, { expiresIn: "7d" });

// Doctor Tokens
exports.doctorAccessToken = (user) =>
  jwt.sign(user, process.env.Doctor_Secret_key, { expiresIn: "10m" });

exports.doctorRefreshToken = (user) =>
  jwt.sign({ _id: user._id }, process.env.REFRESH_TOKEN_SECRET, { expiresIn: "7d" });

// // Patient Tokens
// exports.patientAccessToken = (user) =>
//   jwt.sign(user, process.env.Patient_Secret_Key, { expiresIn: "10m" });

// exports.patientRefreshToken = (user) =>
//   jwt.sign({ _id: user._id }, process.env.REFRESH_TOKEN_SECRET, { expiresIn: "7d" });




