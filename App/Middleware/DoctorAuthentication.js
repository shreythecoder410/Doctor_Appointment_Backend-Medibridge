
// const status_code = require("../Helper/http_status_code")
// const jwt = require("jsonwebtoken");
// const DoctorAuthentication = async (req,res,next)=>{
// const token =
//   req.cookies?.token ||                                 // from cookie
//   req.body?.token ||                                    // from POST body
//   req.query?.token ||                                   // from URL query
//   req.headers['access_it'] ||                           // custom header
//   req.headers.authorization?.split(" ")[1]; 
  
// if(!token){
//     return res.status(status_code.forbidden).json({
//         Message:"Invalid Token"
//     })
// }
// try{
//  const decoded = await jwt.verify(token,process.env.Doctor_Secret_key);
//  console.log("Decoded token for doctor:", decoded);
// if(decoded.role !== 'doctor'){
//     return res.status(status_code.unauthorized).json({
//         Message:"Sorry! only doctors can access this page...."
//     })
// }
// req.user = decoded;
// next();
// }
// catch(error){
//         res.status(500).json({
//             Message:"Error ocucured....",
//             Error:error           
//         })
//     }  
// }
// module.exports = DoctorAuthentication;


const status_code = require("../Helper/http_status_code");
const jwt = require("jsonwebtoken");
const doctor = require("../Model/DoctorModel"); 

const DoctorAuthentication = async (req, res, next) => {
  const token =
    req.cookies?.token ||
    req.body?.token ||
    req.query?.token ||
    req.headers['access_it'] ||
    req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(status_code.forbidden).json({
      Message: "Invalid Token",
    });
  }

  try {
    const decoded = await jwt.verify(token, process.env.Doctor_Secret_key);
    console.log("Decoded token for doctor:", decoded);

    if (decoded.role !== "doctor") {
      return res.status(status_code.unauthorized).json({
        Message: "Sorry! only doctors can access this page....",
      });
    }

    // Fetch the full doctor object from DB
    const doctorData = await doctor.findById(decoded.id);

    if (!doctorData || !doctorData.isverified || !doctorData.isapproved) {
      return res.redirect("/doctor/login");
    }

    req.user = doctorData;

    next();
  } catch (error) {
    console.log("Doctor Auth Error:", error);
    res.status(500).json({
      Message: "Error occurred....",
      Error: error.message,
    });
  }
};

module.exports = DoctorAuthentication;
