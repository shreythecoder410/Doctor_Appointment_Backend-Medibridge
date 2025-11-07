
const status_code = require("../Helper/http_status_code")
const jwt = require("jsonwebtoken");
const AdminAuthentication = async (req,res,next)=>{
const token =
  req.cookies?.token ||                                 // from cookie
  req.body?.token ||                                    // from POST body
  req.query?.token ||                                   // from URL query
  req.headers['access_it'] ||                           // custom header
  req.headers.authorization?.split(" ")[1]; 
  
if(!token){
    return res.status(status_code.forbidden).json({
        Message:"Invalid Token"
    })
}
try{
 const decoded = await jwt.verify(token,process.env.Admin_Secret_key);
if(decoded.role !== 'admin'){
    return res.status(status_code.unauthorized).json({
        Message:"Sorry! only  can admin can access this page...."
    })
}
req.user = decoded;
next();
}
catch(error){
        res.status(500).json({
            Message:"Error ocucured....",
            Error:error           
        })
    }  
}
module.exports = AdminAuthentication;