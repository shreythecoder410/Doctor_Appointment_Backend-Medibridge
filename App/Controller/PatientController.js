const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const fs = require("fs");
const path = require("path");
const nodemail = require("nodemailer");

const doctor = require("../Model/DoctorModel");
const medicareotp = require("../Model/DoctorOtpmodel");
const verified_doctor = require("../Model/Verified_doctor");
const statusCode = require("../Helper/http_status_code");
const useradmin = require("../Model/UserModel");
const errorCode = require("../Helper/http_status_code");
const EmailVerification = require("../Model/DoctorOtpmodel");

const deleteschema = require("../Model/deleteprofile");

const { hash } = require("crypto");
const { error } = require("console");
const removefile = (filepath) => {
  const fullpath = path.join(__dirname, '..', '..', filepath)
  fs.unlink(filepath, (error, _) => {
    if (error) {
      console.log("Error occured: ", error);

    }
    else
      console.log("File removed..");

  })
}
require("dotenv").config();
const transporter = nodemail.createTransport({
  service: "gmail",
  port: process.env.EMAIL_PORT,
  secure: false,
  auth: {
    user: process.env.EMAIL,
    pass: process.env.PASSWORD
  }
});

const sendEmailVerificationOTP = (email, otp) => {
  transporter.sendMail({
    // from:process.env.EMAIL,
    to: email,
    subject: "Email verification otp",
    text: `Your Otp is ${otp}`
  })
}

/***OTP resend Function*********/
async function resend_otp(email) {
  const otp = Math.floor(10000 + Math.random() * 34000).toString();

  const hashotp = await bcrypt.hash(otp, 10);

  await EmailVerification.create({
    email: email,
    otp: hashotp
  });

  sendEmailVerificationOTP(email, otp)
}
/***OTP resend Function*********/

class PatientController {

  // ==================== Register (Patient only) ====================
  async register(req, res) {
    const filepath = req.file.path;
    try {
      const { name, email, password, phone, image } = req.body;
      if (!name || !email || !password || !phone) {
        removefile(filepath);
        return res.status(statusCode.badRequest).json({
          message: 'All fields are required'
        });
      }



      const existUser = await useradmin.findOne({ email });
      if (existUser) {
        removefile(filepath);
        return res.status(statusCode.badRequest).json({
          message: 'User already exists'
        });
      }

      const hashedPassword = await bcrypt.hash(password, 10);


      const otp = Math.floor(10000 + Math.random() * 34000).toString();

      const hashotp = await bcrypt.hash(otp, 10);

      await EmailVerification.create({
        email: email,
        otp: hashotp
      });
      sendEmailVerificationOTP(email, otp);
      const user = await new useradmin({
        name,
        email,
        password: hashedPassword,
        phone: phone,
        image: filepath
      }).save();




      res.status(errorCode.created).json({
        message: 'Registration successful. OTP sent to your email.',
        user: user,
      });


    } catch (err) {
      removefile(filepath);
      console.error(err);
      res.status(statusCode.internalServerError).json({
        message: 'Registration failed',
        Error: err.message
      });
    }
  }

  // ==================== OTP Verification ====================
  async verifyOtp(req, res) {
    try {

      const { email, otp } = req.body;

      if (!email || !otp) {
        return res.status(errorCode.badRequest).json({ status: false, message: "All fields are required" });
      }

      const existingUser = await useradmin.findOne({ email });
      if (!existingUser) {
        return res.status(errorCode.noContent).json({ status: "failed", message: "Email doesn't exist" });
      }

      if (existingUser.is_verified) {
        return res.status(statusCode.badRequest).json({ status: false, message: "Email already verified" });
      }

      const emailVerification = await EmailVerification.findOne({ email: email }).sort({ createdAt: -1 });
      console.log(emailVerification);

      if (!emailVerification) {
        resend_otp(email);
        return res.status(statusCode.badRequest).json({ status: false, message: "Invalid OTP or expired and otp again resend" });
      }
      const isOtpmatch = await bcrypt.compare(otp, emailVerification.otp);
      if (!isOtpmatch) {
        resend_otp(email);
        return res.status(errorCode.forbidden).json({
          Message: "Sorry! Otp does'nt match and otp resend again"
        })
      }

      await useradmin.findOneAndUpdate({ email: email },
        {
          is_verified: true
        },
        { new: true }
      )
      await EmailVerification.deleteMany({ email: email });

      res.status(statusCode.ok).json({ status: true, message: "Email verified successfully" });

    } catch (err) {
      console.error(err);
      res.status(statusCode.internalServerError).json({ status: false, message: "Verification failed" });
    }
  }

  // ==================== Login (Admin + Patient) ====================
  async login(req, res) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(statusCode.badRequest).json({
          message: 'All fields are required'
        });
      }

      const user = await useradmin.findOne({ email });

      if (!user) {
        return res.status(statusCode.notFound).json({
          message: 'User not found'
        });
      }

      if (!user.is_verified) {
        return res.status(errorCode.badRequest).json({
          status: false,
          message: 'Please verify your email first'
        });
      }

      if (user.role !== 'patient') {
        return res.status(errorCode.forbidden).json({
          message: 'Unauthorized login attempt'
        });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(statusCode.badRequest).json({
          message: 'Invalid credentials'
        });
      }

      const token = jwt.sign({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }, process.env.Patient_Secret_Key, { expiresIn: "2h" });

      res.status(errorCode.ok).json({
        message: 'Login successful',
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          image: user.image
        },
        Token: token
      });

    } catch (err) {
      console.error(err);
      res.status(500).json({
        message: 'Login failed',
        Error: err.message
      });
    }
  }

  // ==================== Forgot Password: Send Reset Link ====================
  async resetPasswordLink(req, res) {
    try {
      const { email } = req.body;

      if (!email) {
        return res.status(statusCode.badRequest).json({ status: false, message: "Email is required" });
      }
      const user = await useradmin.findOne({ email });
      if (!user) {
        return res.status(404).json({ status: false, message: "Email doesn't found" });
      }

      const secret = user._id + process.env.Patient_Secret_Key;
      const token = jwt.sign({ userID: user._id }, secret, { expiresIn: '20m' });

      const resetLink = `${process.env.FRONTEND_HOST}/account/reset-password-confirm/${user._id}/${token}`;

      await transporter.sendMail({
        from: process.env.EMAIL,
        to: user.email,
        subject: "Password Reset Request",
        html: `
          <p>Hello ${user.name},</p>
          <p>Please click the following link to reset your password:</p>
          <a href="${resetLink}">${resetLink}</a>
          <p>This link will expire in 20 minutes.</p>
        `
      });

      res.status(errorCode.ok).json({ status: true, message: "Password reset link sent to email", resetLink });

    } catch (err) {
      console.error(err);
      res.status(statusCode.internalServerError).json({
        status: false, message: "Failed to send reset link",
        Error: err.message
      });
    }
  }

  // ==================== Reset Password Handler ====================
  async confirmPassword(req, res) {
    try {
      const { password, confirm_password } = req.body;
      const { id, token } = req.params;

      if (!password || !confirm_password) {
        return res.status(400).json({ message: "Both password fields are required" });
      }

      if (password !== confirm_password) {
        return res.status(400).json({ message: "Passwords do not match" });
      }

      const user = await useradmin.findById(id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const secret = user._id + process.env.Patient_Secret_Key;
      jwt.verify(token, secret); // throws error if invalid

      const hashedPassword = await bcrypt.hash(password, 10);
      await useradmin.findByIdAndUpdate(user._id, { password: hashedPassword });

      res.status(200).json({ message: "Password reset successful" });

    } catch (err) {
      console.error(err);
      res.status(500).json({
        message: "Password reset failed",
        Error: err.message
      });
    }
  }

  // ==================== Update Password (Logged-in) ====================
  async updatePassword(req, res) {
    try {
      const { password } = req.body;
      const userId = req.user._id;

      if (!password) {
        return res.status(400).json({ message: 'Password is required' });
      }


      const hashedPassword = await bcrypt.hash(password, 10)
      await useradmin.findByIdAndUpdate(userId, { password: hashedPassword });

      res.status(200).json({ message: 'Password updated successfully' });

    } catch (err) {
      console.error(err);
      res.status(500).json({
        message: 'Failed to update password',
        Error: err.message
      });
    }
  }

  // patient Dashboard...........................

  async dashboard(req, res) {
    try {
      if (req.user.role !== 'patient') {
        return res.status(403).json({ message: "Access denied" });
      }

      res.status(200).json({
        message: `Welcome to your dashboard, ${req.user.name}`
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Error loading dashboard" });
    }
  }

  //patient Profile Details.............................

  async userProfile(req, res) {
    try {
      const user = await useradmin.findById(req.user._id).select('-password');
      res.status(200).json({
        message: 'User profile',
        user: user
      });
    } catch (err) {
      res.status(500).json({ message: 'Unable to load profile' });
    }
  }

  //Update Name....................................

  // async updateName(req, res) {
  //   try {
  //     const { name } = req.body;

  //     if (!name) {
  //       return res.status(400).json({ message: "Name is required" });
  //     }

  //      const user = await useradmin.findByIdAndUpdate(req.user._id,{
  //       name:name
  //      });
  //     await user.save();

  //     res.status(200).json({ message: "Name updated successfully" });
  //   } catch (err) {
  //     console.error(err);
  //     res.status(500).json({ message: "Failed to update name" });
  //   }
  // }

  /*Edit profile*/
  async editprofile(req, res) {
    const profilePath = req.file.path
    try {
      const { Newname, newphone, email } = req.body;
      const emailexists = await useradmin.findOne({ email: email });
      if (!emailexists) {
        removefile(profilePath);
        return res.status(errorCode.notFound).json({
          Message: "Email does'nt exists"
        });
      }
      removefile(emailexists.image)
      await useradmin.findOneAndUpdate({ email: req.user.email }, {
        image: profilePath,
        phone: newphone,
        Newname: Newname
      });
      res.status(200).json({
        Message: "User updated successfully...."
      })
    }
    catch (error) {
      removefile(profilePath);
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
  }
  /*********************Edit profile*****************/
  /*************************Delete profile**************/
  async deleteProfile(req, res) {
    try {
      const delete_it = req.body;
      const data = await useradmin.findById(req.user.id)
      if (delete_it === "yes") {
        const backup = await deleteschema.create({
          name: data.name,
          email: data.email,
          phone: data.phone,
          image: data.image,
          role: data.role
        });
        await data.save();
        await useradmin.findByIdAndDelete(req.user.id);

        return res.status(errorCode.ok).json({
          Message: "Data deleted successfully.."
        });
      }
      else {
        return res.status(errorCode.badRequest).json({
          Message: "Sorry! press yes first..."
        })
      }
    }
    catch (error) {
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
  }





  /******Avability Schema*******/

  async getAllDoctors(req,res){
      try{
      const all_doctors = await doctor.aggregate([{
        $project:{
          _v:0,
          _id:0,
          isverified:0,
          createdAt:0,
          updatedAt:0
        }
      }
      ])
      res.status(errorCode.ok).json({
          Message:" All Doctor result fetched successfully......",
          Doctors:all_doctors
      });
  
      }
      catch (err) {
      console.error(err);
      res.status(500).json({ Error:err });
    }
      
  }

  async show_avalaibilitydoctors(req,res){
    try{
      const {city}=req.body;
        const all_doctors = await avaibaility.aggregate([{
          $lookup:{
            from:"doctors",
            localField:"doctorId",
            foreignField:"_id",
            as:"doctor"
          }
        },
        {
          $unwind:"$doctor"
        },
        {
          $match:{
            isavailable:true,
            "doctor.city":city
          }
        },
        {
         $project:{
             day:1,
            location:1,
            sessions:1,
            isavailable:1,
            "doctor.name":1,
            "doctor.email":1,
            "doctor.specialization":1,
            "doctor.city":1,
            "doctor.phone":1
          }}
      ]);
 console.log(all_doctors);
 
      res.status(errorCode.ok).json({
        Message:"All available data based on your current location......",
        Data:all_doctors
      })
    }
     catch (error) {
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
  }
  
// isavailable
  async search_avalaibilitybyspecialist(req,res){
    try{
      const {specialization,city} = req.body;
        const available = await avaibaility.aggregate([{
          $lookup:{
            from:"doctors",
            localField:"doctorId",
            foreignField:"_id",
            as:"doctor"
          }
        },
        {
          $unwind:"$doctor"
        },{
          $match:{
             "doctor.specialization":{$in:[specialization]},
             "doctor.city":city
          },
          
        },

        {
          $project:{
            _id:1,
            day:1,
            location:1,
            sessions:1,
            isavailable:1,
            "doctor.name":1,
            "doctor.email":1,
            "doctor.specialization":1,
            "doctor.city":1
          }
        }
      
      ]);
      
      res.status(errorCode.accepted).json({
        Message:"All doctors present here",
        Avaialable:available
      })
    }
     catch (error) {
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
  }

  
/******Avability Schema*******/



/******Appointment Schema*******/ 

async appointment(req,res){
  try {
    const id = req.params.id;

    console.log("📌 Received appointment ID from URL:", id);

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ Message: "Invalid availability ID format" });
    }

    const idexists = await avaibaility.findById(id);

    if (!idexists) {
      return res.status(errorCode.notFound).json({
        Message: "No such available doctor.."
      });
    }

    console.log("✅ Availability record found:", idexists);

    if (idexists.isavailable !== true) {
      return res.status(errorCode.notFound).json({
        Message: "Doctor is not available......"
      });
    }

    const { timeslot, reason, date } = req.body;

    if (new Date(date) < new Date().setHours(0, 0, 0, 0)) {
      return res.status(errorCode.forbidden).json({
        Message: "Invalid date (cannot book past date)"
      });
    }

    console.log("🧾 Booking appointment for:", req.user.name, req.user._id);

    const user_appointment = await appointment.create({
      patientId: req.user._id,
      doctor_availableId: idexists._id,
      timeSlot: timeslot,
      reason,
      date
    });

    console.log("✅ Created appointment:", user_appointment);

    const complete_details = await appointment.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(user_appointment._id) } },
      {
        $lookup: {
          from: "avaibilities",
          localField: "doctor_availableId",
          foreignField: "_id",
          as: "avaibility"
        }
      },
      { $unwind: "$avaibility" },
      {
        $lookup: {
          from: "doctors",
          localField: "avaibility.doctorId",
          foreignField: "_id",
          as: "doctor"
        }
      },
      { $unwind: "$doctor" },
      {
        $project: {
          _id: 1,
          date: 1,
          timeSlot: 1,
          reason: 1,
          status: 1,
          "availability.day": "$avaibility.day",
          "availability.location": "$avaibility.location",
          "doctor.name": 1,
          "doctor.email": 1,
          "doctor.phone": 1,
          "doctor.specialization": 1,
          "avaibility.isverified": 1
        }
      }
    ]);

    res.status(errorCode.created).json({
      Message: "Appointment request sent successfully",
      appointment: complete_details
    });

  } catch (error) {
    console.error("❌ Error booking appointment:", error);
    res.status(500).json({
      Message: "Error occurred while booking appointment",
      Error: error.message
    });
  }
}

/*********************Cancel Appointments********************/ 
async cancel_appointment(req,res){
  try{
    const id = req.params.id;
    const idexists = await appointment.findById(id);
      if(!idexists){
            return res.status(errorCode.notFound).json({
              Message:"No such appointment found........."
            })
     }
  if(!idexists){
      return res.status(errorCode.notFound).json({
        Message:"No such appointments"
      })
    }
      // if(!idexists.date <Date.now){
      //           idexists.status = 'cancelled';
      //           await idexists.save();
      //           return res.status(errorCode.noContent).json({
      //             Message:"Appointment Date expired........."
      //           })
      // }

    if(idexists.status === 'cancelled' && idexists.status !=='completed')
      {
         return res.status(errorCode.notFound).json({
        Message:"Either completed or already cancelled....."
         })
    }
    idexists.status = 'cancelled';
    await idexists.save();
    res.status(errorCode.ok).json({
      Message:"Appointment cancelled"
    })
    
  
     

  }
  catch(error){
     res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
  }
}
/*********************Cancel Appointments********************/ 

/**********************Delete Appointments*******************/ 
async delete_appointment(req,res){
    try{
    const id = req.params.id;
    const idexists = await appointment.findById(id);
    if(!idexists){
      return res.status(errorCode.notFound).json({
        Message:"No such appointments"
      })
    }
    if(idexists.status!=='cancelled'){
      return res.status(errorCode.forbidden).json({
        Message:"First cancel the request............"
      })
    }

    await idexists.findByIdAndDelete(id);
    res.status(errorCode.ok).json({
      Message:"Appointment cancelled..............."
    })
    }
    catch(error){
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
   }
/**********************Delete Appointments*******************/ 

/**********************all appointments*********************/ 
async all_appointments(req,res){
  try{
    const all_appointments = await appointment.findOne({patientId:req.user._id});
    console.log(all_appointments);
    
    if(!all_appointments){
        return res.status(errorCode.notFound).json({
          Message:"No appointments found................"
        })
    }
          const allappointments = await appointment.aggregate([
            {
 $match: {
          patientId: new mongoose.Types.ObjectId(req.user._id)
        }
            },
            {
  
      $lookup:{
        from:"avaibilities",
        localField:"doctor_availableId",
        foreignField:"_id",
        as:"avaibility"
      }
     },{
        $unwind:"$avaibility"
     },

     {
  $lookup:{
    from:"doctors",
    localField:"avaibility.doctorId",
    foreignField:"_id",
    as:"doctor"
  }
     },
    
     {
      $unwind:"$doctor"
     },
    //  {
    //   $match:{
    //     patientId:new mongoose.Types.ObjectId(req.user_id)
    //   }
    //  },
     {
      $project:{
        _id:1,
         date: 1,
      timeSlot: 1,
      reason: 1,
      status: 1,
      "availability.day": 1,
      "availability.location": 1,
      "doctor.name": 1,
      "doctor.email": 1,
      "doctor.phone": 1,
      "doctor.specialization": 1,
      }
     }

          ]);

console.log(allappointments);

    res.status(errorCode.accepted).json({
      Message:"All appointments are.............",
      Appointments:allappointments
    })


  }
  catch(error){
    res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
  }
}

/**********************all appointments*********************/

  /******Appointment Schema*******/ 


}

module.exports = new PatientController();