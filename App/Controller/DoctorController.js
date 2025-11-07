const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const fs = require("fs");
const path = require("path");
const nodemail = require("nodemailer");

const doctor = require("../Model/DoctorModel");
const medicareotp = require("../Model/DoctorOtpmodel");
const verified_doctor = require("../Model/Verified_doctor");
const errorCode = require("../Helper/http_status_code");
const validatedoctorform = require("../Validation/DoctorRegister_Validation");
const { error } = require("console");

const deleteschema = require("../Model/deleteprofile");

// const removefile = (filepath)=>{
//     const fullpath = path.join(__dirname,'..','..',filepath)
//      fs.unlink(filepath,(error,_)=>{
//          if(error){
//             console.log("Error occured: ",error);
            
//          }
//          else
//           console.log("File removed..");
          
//      })
// }

const removefile = (filepath)=>{
    const fullpath = path.join(__dirname,'..','..',filepath)
     fs.unlink(filepath,(error,_)=>{
         if(error){
            console.log("Error occured: ",error);
            
         }
         else
          console.log("File removed..");
          
     })
}

require("dotenv").config();
const transporter = nodemail.createTransport({
    service:"gmail",
    port:process.env.EMAIL_PORT,
    secure:false,
    auth:{
     user:process.env.EMAIL,
     pass:process.env.PASSWORD
    }
})

const registermail  =(email,otp)=>{
    transporter.sendMail({
        to:email,
        subject:"Registration verification OTP",
        text:`Your Otp is ${otp}`
    })
}

const forgotmail = (email,otp)=>{
    transporter.sendMail({
        to:email,
        subject:"Password Reset verification OTP",
        text:`Your Otp is ${otp} for password verification....`
    })
}

/***OTP resend Function*********/


async function resend_otp(email) {
  const otp = Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit OTP
  const hashedOtp = await bcrypt.hash(otp, 10);

  const record = await EmailVerification.create({ email, otp: hashedOtp });

  // ✅ Debug log
  console.log("New OTP created at:", record.createdAt);
  console.log("Plain OTP sent to user (for testing):", otp); // only for dev/testing

  await registermail(email, otp);
}
/***OTP resend Function*********/

class DoctorController{
/***************Email verifcation****************************/
async doctoremailverification(req,res){
    try{
        const {email,otp} = req.body;
        // checking before registration verification.......
        const emailexists = await doctor.findOne({email});
        if(!emailexists) {
          return res.status(errorCode.notFound).json({
            Message:"Email not found"
          })
        }

        
        if(emailexists.isverified && !emailexists.isapproved){
               return res.status(errorCode.ok).json({
                Message:"Email already verified. Awaiting admin approval."
               })
        }

          
        if(emailexists.isverified && emailexists.isapproved){
               return res.status(errorCode.ok).json({
                Message:"You are already verified and approved. Please login."
               })
        }

        const recentotp = await medicareotp.findOne({email:email}).sort({createdAt:-1});
       if(!recentotp){
        resend_otp(email);
        return res.status(errorCode.badRequest).json({
             Message:"Otp is expired or does'nt exists..."            
        })
       }
    
        
       const isOtp = await bcrypt.compare(otp,recentotp.otp);
       if(!isOtp){
          resend_otp(email);
        return res.status(errorCode.unauthorized).json({
            Message:"OTP does'nt match...."
        })
       }

        emailexists.isverified = true;
        
        await emailexists.save();

        await medicareotp.deleteMany({email:emailexists.email})

        // response
        res.status(errorCode.accepted).json({
            Message:`Doctor verrified successfully ${emailexists.email}`,
            Instruction:`Now dont't delay and try to login.....`
        })
    
    }
    catch(error){
        res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message          
        })
    }
}   
/***************Email Verification****************************/

/***************Doctor Register****************************/
async doctoregister(req,res){
    const profilePath = req?.files?.profileimage?.[0]?.path ?? '';// change
const degreePath = req?.files?.degree?.[0]?.path ?? '';

    try{
        
        const {name,email,password,phone,profileimage,city,address,specialization,board,degree,experience} = req.body;// change

        const array_of_specialization = req.body.specialization.split(",").map(item => item.trim());
       const array_of_board = req.body.board.split(",").map(item => item.trim());

       const fixedbody ={
        ...req.body,
        specialization:array_of_specialization,
        board:array_of_board,
        profileimage:profilePath,
        degree:degreePath
       }
        const {error,value} = validatedoctorform.validate(fixedbody);
        if(error){
        removefile(profilePath);
        removefile(degreePath);
        return res.status(errorCode.forbidden).json({
            Message:"Error occured... ",
            Error:error.message
        });
        }

        const emailexists = await doctor.findOne({email:value.email});
        if(emailexists){
        removefile(profilePath);
        removefile(degreePath);
        return res.status(errorCode.forbidden).json({
            Message:"Email already exists..."
        })
        }

      
       const hashpassword = await bcrypt.hash(password,10);

       const doctor_user = await doctor.create({
        name:value.name,
        email:value.email,
        phone:value.phone,
        password:hashpassword,
        profileimage: value.profileimage,
        degree: value.degree,
        city:value.city,
        address:value.address,
        specialization:array_of_specialization,
        board:array_of_board,
         experience:value.experience // change
       });
       await doctor_user.save()
       
       console.log(doctor_user);
       
       const otp = Math.floor(120000 + Math.random()*360000).toString();
       const hashedPassword = await bcrypt.hash(otp,10);
       
       const ot = await medicareotp.create({
        email:email,
        otp:hashedPassword
       })
   
        console.log(ot);
        
       res.status(errorCode.created).json({
        Message:"Doctor created successfully....",
        Instruction:"Now verify your otp sent to your mail",
        User:doctor_user
       });


       
    }
     catch(error){
        removefile(profilePath);
        removefile(degreePath);
        res.status(500).json({
            Message:"Error ocucured............",
            Error:error.message            
        })
    }
}
/***************Doctor Register****************************/

/***************Doctor Login****************************/
async doctor_login(req,res){
    try{
// admin approval is required here....
   const {email,password}= req.body;
   const emailexists = await doctor.findOne({email:email});
   if(!emailexists){
    return res.status(errorCode.notFound).json({
        Message:"No such registration done yet...."
    })
   }
   
if(emailexists.role !== 'doctor'){
           
    return res.status(statusCode.unauthorized).json({ message: 'Unauthorized access' });
}
   
if(emailexists.isverified === false){
    resend_otp(emailexists.email)
return res.status(errorCode.forbidden).json({
  Message:"Please verify your otp first send to your mail"
})
}

const isMatch = await bcrypt.compare(password,emailexists.password);
     
   if(!isMatch){
     return res.status(errorCode.unauthorized).json({
        Message:"Password does'nt match......."
     })
   }

   const alreadyexists = await verified_doctor.findOne({doctor_id:emailexists.id})
 
   if(!alreadyexists){
   await verified_doctor.create({
        doctor_id:emailexists.id
    });
    console.log("created");
    
   }
   else{
    console.log("Not created.....");
    
   }

 
   
    const isverified =await verified_doctor.findOne({doctor_id:emailexists.id});
    if(isverified.isverified === false){
        return res.status(errorCode.forbidden).json({
            Message:"Please wait for the admin to approve you....."
        })
    }
    const payload = {
        id:emailexists.id,
        name:emailexists.name,
        email:emailexists.email,
        phone:emailexists.phone,
        specialization:emailexists.specialization,
        role:emailexists.role
    }
    const token = await jwt.sign(payload,process.env.Doctor_Secret_key,{expiresIn:"2hr"});
    return res.status(errorCode.accepted).json({
        Message:"Doctor Login successfully....",
        Token:token
    })
    }

     catch(error){
        res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
    }
}


async doctor_dashboard(req,res){
    try{
       res.status(errorCode.ok).json({
        Message:"Welcome to doctor dashboard...",
        User:req.user
       })
    }
     catch(error){
        res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
    }  
}

/***************Doctor Login****************************/ 

/***************Update Password****************************/ 
async update_password(req,res){
    try{
      
      const {oldpassword,password,confirmpassword} = req.body;
      const emailexists = await doctor.findOne({email:req.user.email});
      if(!emailexists){
        return res.status(errorCode.notFound).json({
            Message:"Email Not found...."
        })
      }
    const isOldMatch = await bcrypt.compare(oldpassword,emailexists.password);
             if(!isOldMatch){
                return res.status(errorCode.badRequest).json({
                    Message:"Old password does'nt match"
                })
             }
      if(password !== confirmpassword){
        return res.status(errorCode.badRequest).json({
            Message:"Please password and confirm password"
        })
      }
      const hashpassword = await bcrypt.hash(password,10);
     await doctor.findByIdAndUpdate(emailexists.id,{
           password:hashpassword
     });
     res.status(errorCode.created).json({
        Message:`Password updated successfully for ${emailexists.email}`
     })
    }
    catch(error){
        res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
    } 
}
/***************Update Password****************************/ 
/***************Reset Password Email Verification****************************/ 
async forgot_password_verification(req,res){
    try{
           const {email} = req.body;
           const emailexists = await doctor.findOne({email:email});
           if(!emailexists){
            return res.status(errorCode.notFound).json({
                Message:"Sorry! no such email found as doctor"
            });
           }
        const otp = Math.floor(120000 + Math.random()*190000).toString();
        
        const hashotp = await bcrypt.hash(otp,10);
        await medicareotp.create({
            email:emailexists.email,
            otp:hashotp
        });
        forgotmail(email,otp);
        res.status(errorCode.ok).json({
            Message:"Forgot password otp send to your mail.........."
        });
    }
    catch(error){
        res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
    }  
}
/***************Reset Password Email Verification****************************/ 
/***************Reset Password****************************/ 
async reset_password(req,res){
    try{
     const {email,password,confirmpassword,otp} = req.body;
     const emailexists = await doctor.findOne({email:email});
     if(!emailexists){
        return res.status(errorCode.notFound).json({
            Message:"Not such email exists...."
        });
     }
     
   const recentotp = await medicareotp.findOne({email}).sort({createdAt:-1});
   if(!recentotp){
    return res.status(errorCode.forbidden).json({
        Message:"No such otp sent to this mail or expired"
    });
   }
   const isOtpMatch = await bcrypt.compare(otp,recentotp.otp);

   if(!isOtpMatch){
    return res.status(errorCode.unauthorized).json({
        Message:"OTP does'nt match ......"
    });
   }

   if(password !== confirmpassword){
    return res.status(errorCode.unauthorized).json({
        Message:"please give password properly in both cases....."
    })
   }

   const hashpassword = await bcrypt.hash(password,10);
   await doctor.findByIdAndUpdate(emailexists.id,{
      password:hashpassword
   });
   
   await medicareotp.deleteMany({email:email});//deleted

   res.status(errorCode.ok).json({
    Message:`For ${emailexists.email} password rest successfully.....`
   })
    }
    catch(error){
 res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
    }
}
/***************Reset Password****************************/ 

async editprofile(req,res){
     const profilePath = req?.files?.profileimage?.[0]?.path || null;
     console.log(profilePath);
     
    try{
        const {Newname,newphone,email} = req.body;
        const emailexists = await doctor.findOne({email:email});
        if(!emailexists){
            removefile(profilePath);
            return res.status(errorCode.notFound).json({
                Message:"Email does'nt exists"
            });
        }

       if(emailexists.profileimage){
         removefile(emailexists.profileimage);
       }
       await doctor.findOneAndUpdate({email:req.user.email},{
        profileimage:profilePath,
        phone:newphone,
        Newname:Newname
       });
       res.status(errorCode.accepted).json({
        Message:"Edit profile done successfully....",
        UserEmail:req.user.email
       })
    }
       catch(error){
        removefile(profilePath);
 res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
    }
}


async userProfile(req, res) {
  try {
    const user = await doctor.findById(req.user.id).select('-password');
    res.status(200).json({
      message: 'User profile',
      user:user
    });
  } catch (err) {
    res.status(500).json({ message: 'Unable to load profile' });
  }
}

/*Delete profile */ 
 async deleteProfile(req,res){
      try{
             const {delete_it} = req.body;
             const data = await doctor.findById(req.user.id)
             if(delete_it === "yes"){
                 const backup = await deleteschema.create({
                  name:data.name,
                  email:data.email,
                  phone:data.phone,
                  image:data.profileimage,
                  role:data.role
                 });
                 await data.save();
                 await doctor.findByIdAndDelete(req.user.id);
                 return res.status(errorCode.ok).json({
                  Message:"Data deleted successfully.."
                 });
             }
             else{
              return res.status(errorCode.badRequest).json({
                Message:"Sorry! press yes first..."
              })
             }
      }
      catch(error){
             res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
      }
    }




 /*********************Avaibility***********************/
    async Avaibility_create(req,res){
        
        try{
              const doctorexists = await doctor.findById(req.user.id);
              console.log(doctorexists);
              
              if(!doctorexists){
                return res.status(errorCode.notFound).json({
                    Message:"Docotor not found"
                });
              }
              const {day,sessions,location} = req.body
              const {error,value} = avaibilityvalidation.validate(req.body);
              if(error){
                 return res.status(errorCode.badRequest).json({
                    Message:"Error occured....",
                    Error:error
                 });
              }
              value.doctorId = doctorexists.id
              const available = await avaibility.create({
                doctorId:value.doctorId,
                day:value.day,
                sessions:value.sessions,
                location:value.location
              });
              await available.save();
              res.status(errorCode.created).json({
                Message:"Avaibility schedule created successfully just to button and turn on isavailable"
              })
        }
        catch(error){
              res.status(500).json({
            Message:"Error ocucuredss....",
            Error:error         
        })
        }
    }

    async allcreated_avaibility(req,res){
        try{
            const doc = await doctor.findOne({email:req.user.email});
            if(!doc){
                return res.status(errorCode.notFound).json({
                    Message:"Doctor not found......"
                });
            }

            const available = await avaibility.aggregate([
                {$match:{doctorId:doc._id}},
                {$project:{
                    createdAt:1,
                    day:1,
                    location:1,
                    sessions:1,
                    isavailable:1  
                }}
            ]);

            res.status(errorCode.ok).json({
                Message:"Avability doctor list......",
                All_data:available
            })
        }
catch(error){
               res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
        }
    }


    async Edit_avaibilitybyid(req,res){
        try{
              const {day,sessions,location}= req.body;
              const id = req.params.id;
              const idexists = await avaibility.findById(id);
              if(!idexists){
                      return res.status(errorCode.notFound).json({
                          Message:"No such avaibaility exists...."
                      })
              }
              const doc = await doctor.findOne({email:req.user.email});
              if(!doc){
                return res.status(errorCode.notFound).json({
                    Message:"Doctor not found"
                })
              }
              await avaibility.findOneAndUpdate({doctorId:doc.id},{
                        day:day,
                        sessions:sessions,
                        location:location
                        
              },{
                new:true
              });

              res.status(errorCode.created).json({
                Message:"Updated successfully...."
              })
        }
        catch(error){
               res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
        }
    }
// 


    async delete_avaibility(req,res){
        try{
              const id = req.params.id;
           const idexists = await avaibility.findById(id);
           if(!idexists){
            return res.status(errorCode.notFound).json({
                Message:"ID does'nt exists....."
            })
           }
             await avaibility.findByIdAndDelete(id);
             res.status(errorCode.ok).json({
                Message:"Deleted successfully........."
             })
        }
        catch(error){
   res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
        }
    }

// 

    

    async isavailable(req,res){
        try{
            const id = req.params.id;
             const avail = await avaibility.findById(id);
             const {do_it} = req.body;
             if(do_it === "yes"){
                  avail.isavailable = true;
                  await avail.save();  
             }
             else if(do_it === "no"){
                    avail.isavailable = false;
                    await avail.save();
             }
             else{
                return res.status(errorCode.forbidden).json({
                    Message:"Invalid statement......."
                })
             }

             res.status(errorCode.accepted).json({
                Message:"Availbility updated............ go and check it"
             });
        }
         catch(error){
   res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
        }
    }

// 
    
 
    /*************************Avaibility*******************/   



    /********************************Appointment*****/
    


   async absent_patient(req,res){
        try{
// 'pending', 'confirmed', 'cancelled', 'completed'
         const avail = await avaibility.findOne({doctorId:req.user.id});
         if(!avail){
            return res.status(errorCode.notFound).json({
                Message:"No such avaibility created yet............."
            })
         } 
          const all_appointments = await appointment.find({doctor_availableId:avail._id});
          all_appointments.forEach(async (appoint)=>{
            if(appoint.date <Date.now()){
              if(appoint.status ==='confirmed'){
                   appoint.status = 'cancelled';
                   appoint.save();
              }
            }

          });
          res.status(errorCode.ok).json({
            Message:"All absent case deleted........",
          })
        }
          catch(error){
   res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
        }
    }



        async doctor_confirmation(req,res){
        try{
            const id = req.params.id;
             const avail = await avaibility.findOne({doctorId:req.user.id});
             if(!avail){
                return res.status(errorCode.notFound).json({
                Message:"No such avaibility created yet............."
            })
             }
             const appoint = await appointment.findById(id);
                      console.log(appoint);
                      
             if(!appoint){
                return res.status(errorCode.notFound).json({
                    Message:"No such avaibility present yet..........."
                })
             }
             console.log(avail._id.toString() === appoint.doctor_availableId.toString());
             
             if(appoint.doctor_availableId.toString() !== avail._id.toString()){
                return res.status(errorCode.notFound).json({
                    Message:"Invalid doctor",

                })
             }
             appoint.status = 'confirmed';
             await appoint.save();
             res.status(errorCode.ok).json({
                Message:"Confirmation done..........",
                Apointment:appoint   
             });

        }
          catch(error){
   res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
        }
       }


       async appointment_completed(req,res){
        try{
          const id = req.params.id;
          const idexists = await appointment.findById(id)
          if(!idexists){
           return res.status(errorCode.notFound).json({
            Message:"Not such appointment register......"
           })
          }
          if(idexists.status !== 'confirmed'){
            return res.status(errorCode.forbidden).json({
                Message:"Either cancelled completed or pending",
                status:idexists.status
            })
          }
          idexists.status='completed';
          await idexists.save();
          res.status(errorCode.ok).json({
            Message:"Appointment done.."
          })     
        }
           catch(error){
   res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
        }
       }
       /**************************************************************/

/**************************************************************/ 
       async all_appointments(req,res){
        try{
               const idexists = await avaibility.find({doctorId:req.user.id});
               if(!idexists){
                return res.status(errorCode.notFound).json({
                    Message:"Never created avaibility"
                })
               }
               
               const all_information = await   Promise.all(idexists.map( async (idexist)=>{
                        const all_appointments =await  appointment.aggregate([
                {$match:{doctor_availableId: new mongoose.Types.ObjectId(idexist._id),
                        
                }},
                 
                {
                 $lookup:{
                    from:"useradmins",
                    localField:"patientId",
                    foreignField:"_id",
                    as:"patient"
                 }
                },
                 {
                    $unwind:"$patient"
                 }
                 ,{
                    $project:{
                        id_:1,
                         date: 1,
                        time: 1,
                       status: 1,
                       symptoms: 1,
                    notes: 1,
                   createdAt: 1,

                  patientId: 1,
                 "patient._id": 1,
                  "patient.name": 1,
                 "patient.email": 1,
                     "patient.phone": 1,
               "patient.gender": 1,
              "patient.age": 1

                    }
                 }

               ]);
               return all_appointments
               }));

               res.status(errorCode.ok).json({
                Message:"Hence all appointments",
                Appointments:all_information.flat(Infinity)
               })
               
        } 
          catch(error){
   res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
        }

        

    }
    /**************************************************************/ 

/**************************************************************/ 

    async Todays_appointments(req,res){
            try{
                 const idexist =await avaibility.find({doctorId:new mongoose.Types.ObjectId(req.user.id)});
                 if(!idexist){
                    return res.status(errorCode.notFound).json({
                        Message:"Avaibility creation done...."
                    })
                 }
                    
                  const startOfDay = new Date();
                   startOfDay.setHours(0, 0, 0, 0);

                 const endOfDay = new Date();
                  endOfDay.setHours(23, 59, 59, 999);
                             
                             
                 const all_information =await   Promise.all(idexist.map( async (idexist)=>{
                        const all_appointments =await  appointment.aggregate([
                {$match:{
                        doctor_availableId: idexist._id,
                        date: Date.now
                }},
                               
                // {
                //     $lookup:{
                //       from:"appointments",
                //       localField:"doctor_availableId" ,
                //       foreignField:"_id",
                //       as:"appoint" 
                //     }
                // },

                // {
                //     $unwind:"$appoint"
                // },
                 
                {
                 $lookup:{
                    from:"useradmins",
                    localField:"patientId",
                    foreignField:"_id",
                    as:"patient"
                 }
                },
                 {
                    $unwind:"$patient"
                 }
                 ,{
                    $project:{
                        id_:1,
                         date: 1,
                        time: 1,
                       status: 1,
                       symptoms: 1,
                    notes: 1,
                   createdAt: 1,

                  patientId: 1,
                 "patient._id": 1,
                  "patient.name": 1,
                 "patient.email": 1,
                     "patient.phone": 1,
               "patient.gender": 1,
              "patient.age": 1

                    }
                 }

               ]);
               return all_appointments
               }));
             const flatten = all_information.flat(Infinity)
            res.status(errorCode.ok).json({
                Message:"Today's appointment",
                All_appointment:flatten
            })
            }
            catch(error){
   res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
        }
        }
/**************************************************************/ 

        /**************************************************************/ 
    async particular_patient_appointment(req,res){
            try{
                 const id = req.params.id;
                 const idexists = await appointment.findById(id);
                 idexists.reason
                 if(!idexists){
                    return res.status(errorCode.notFound).json({
                        Message:"No such appointment found"
                    });
                 }
                 const complete_details = await appointment.aggregate([
                    {
                         $match:{_id: new mongoose.Types.ObjectId(idexists.id)}
                    },
                    {
                               $lookup:{
                                from:"useradmins",
                                localField:"patientId",
                                foreignField:"_id",
                                as:"patient"  
                               }
                    },
                    {
                        $unwind:"$patient"
                    },
                    {
                        $project:{
                           _id:1,
                           "patient.name":1,
                           "patient.email":1,
                            "patient.phone":1,
                             reason:1,
                             Date:1,
                             status:1
                        }
                    }
                 ]);

                 res.status(errorCode.ok).json({
                    Message:"Data fetched.......",
                    Patient_details:complete_details
                 })

            }
            catch(error){
   res.status(500).json({
            Message:"Error ocucured....",
            Error:error.message            
        })
        }
        }

/**************************************************************/ 
        

    /********************************Appointment*****/ 

}

module.exports = new DoctorController();