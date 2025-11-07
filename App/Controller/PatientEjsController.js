const errorCode = require("../Helper/http_status_code");
const { registermail, forgotmail, sendMail } = require("../Utils/mailer");
const { removefile } = require("../Utils/fileutils");
const { patientAccessToken, patientrefreshtoke, patientaccess } = require("../Utils/tokenUtils")
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken")
const bcrypt = require("bcrypt")
const nodemailer = require('nodemailer')
const transporter= require("../Utils/mailer")
const mongoose = require("mongoose")

const doctor = require("../Model/DoctorModel");
const medicareotp = require("../Model/DoctorOtpmodel");
const verified_doctor = require("../Model/Verified_doctor");
const statusCode = require("../Helper/http_status_code");
const useradmin = require("../Model/UserModel");
const avaibaility = require("../Model/Avaibility_Schema")
const AppointmentModel = require("../Model/appointment_Schema")

const EmailVerification = require("../Model/DoctorOtpmodel");


// async function resend_otp(email) {
//   const otp = Math.floor(10000 + Math.random() * 34000).toString();

//   const hashotp = await bcrypt.hash(otp, 10);

//   await EmailVerification.create({
//     email: email,
//     otp: hashotp
//   });

async function resend_otp(email) {
  const otp = Math.floor(10000 + Math.random() * 34000).toString();
  const hashotp = await bcrypt.hash(otp, 10);

  await EmailVerification.create({
    email: email,
    otp: hashotp
  });

  try {
  await registermail(email, otp);
} catch (err) {
  console.error("Resend OTP mail failed:", err.message);
}
}

class PatientEjsController {

  async authForm(req, res) {
    try {
      res.render('patient/auth', {
        error: req.flash('error'),
        success: req.flash('success')
      });
    } catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      });
    }
  }

  async register(req, res) {
    const filepath = req.file.path;
    try {

      const { name, email, password, phone, image } = req.body;
      if (!name || !email || !password || !phone) {
        removefile(filepath);
        req.flash('error', 'All fileds are required....');
        return res.redirect('/patient/auth');
      }

      const existUser = await useradmin.findOne({ email });
      if (existUser) {
        removefile(filepath);
        req.flash('error', 'Already exists');
        return res.redirect('/patient/auth');
      }

      const hashedPassword = await bcrypt.hash(password, 10);


      const otp = Math.floor(10000 + Math.random() * 34000).toString();

      const hashotp = await bcrypt.hash(otp, 10);

      await EmailVerification.create({
        email: email,
        otp: hashotp
      });

     await registermail(email, otp);

      const user = await new useradmin({
        name,
        email,
        password: hashedPassword,
        phone: phone,
        image: filepath
      }).save();




      req.flash('success', 'Registration successful! Otp also send in your mail...');
      res.redirect('/patient/verify-otp')

    }
    catch (error) {
      removefile(filepath);
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      })
    }
  }

  async otpcheck(req, res) {
    try {
      res.render('patient/patientsotp')
    }
    catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      })
    }
  }

  async verifyotp(req, res) {
    try {

      const { email, otp } = req.body;

      if (!email || !otp) {
        req.flash('success', 'Registration successful! Otp also send in your mail...');
        return res.redirect('/patient/verify-otp');

      }

      const existingUser = await useradmin.findOne({ email });
      if (!existingUser) {
        req.flash('error', 'Email does not exists ....');
        return res.redirect('/patient/verify-otp')
      }

      if (existingUser.is_verified) {
        req.flash('error', 'Already verified......');
        return res.redirect('/patient/verify-otp')
      }

      const emailVerification = await EmailVerification.findOne({ email: email }).sort({ createdAt: -1 });
      console.log(emailVerification);

      if (!emailVerification) {
        resend_otp(email);
        req.flash('error', 'Email otp resend to your mail ....');
        return res.redirect('/patient/verify-otp')
      }
      const isOtpmatch = await bcrypt.compare(otp, emailVerification.otp);
      if (!isOtpmatch) {
        resend_otp(email);
        req.flash('error', 'OTP doesnt match and resend again....');
        return res.redirect('/patient/verify-otp')
      }

      await useradmin.findOneAndUpdate({ email: email },
        {
          is_verified: true
        },
        { new: true }
      )
      await EmailVerification.deleteMany({ email: email });
      req.flash('success', 'Email verified successfully.....');
      return res.redirect('/patient/auth')
    }
    catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      })
    }
  }

  async forgotpasswordlinkPage(req, res) {
    try {
      res.render("patient/forgetpasswordlink", {
        success: req.flash("success"),
        error: req.flash("error")
      });
    } catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      })
    }
  }



  async forgotpasswordlink(req, res) {
    const { email } = req.body;

    if (!email) {
      req.flash("error", "Email is required.");
      return res.redirect("/patient/forgetpasswordlink");
    }

    const user = await useradmin.findOne({ email });
    if (!user) {
      req.flash("error", "User not found.");
      return res.redirect("/patient/forgetpasswordlink");
    }

    const secret = user._id + process.env.Patient_Secret_Key;
    const token = jwt.sign({ userID: user._id }, secret, { expiresIn: "20m" });

    const resetLink = `${process.env.FRONTEND_HOST}/patient/account/reset-password-confirm/${user._id}/${token}`;


    // Send email
    // await transporter.sendMail({
    //   from: process.env.EMAIL,
    //   to: email,
    //   subject: "Password Reset Link",
    //   html: `
    //     <p>Hello ${user.name || "User"},</p>
    //     <p>Click below to reset your password:</p>
    //     <a href="${resetLink}">${resetLink}</a>
    //     <p>This link expires in 20 minutes.</p>
    //   `
    // });

    await forgotmail(email, resetLink, user.name);


    req.flash("success", "Reset link sent to your email.");
    res.redirect("/patient/forgetpasswordlink");
  }



  async resetPasswordform(req, res) {

    try {
      const { id, token } = req.params;
      res.render("patient/resetpassword", {
        userId: id,
        token: token,
        error: req.flash("error"),
        success: req.flash("success")

      });
    } catch (error) {
      res.status(500).send("Something went wrong");
    }
  }


  async resetPassword(req, res) {
    try {
      const { password, confirm_password } = req.body;
      const { id, token } = req.params;

      if (!password || !confirm_password) {
        req.flash("error", "Both fields are required");
        return res.redirect("back");
      }

      if (password !== confirm_password) {
        req.flash("error", "Passwords do not match");
        return res.redirect("back");
      }

      const user = await useradmin.findById(id);
      if (!user) {
        req.flash("error", "User not found");
        return res.redirect("back");
      }

      const secret = user._id + process.env.Patient_Secret_Key;
      jwt.verify(token, secret);

      const hashedPassword = await bcrypt.hash(password, 10);
      await useradmin.findByIdAndUpdate(user._id, { password: hashedPassword });

      req.flash("success", "Password reset successful! Please log in.");
      res.redirect("/patient/auth");
    } catch (err) {
      req.flash("error", "Invalid or expired link");
      res.redirect("back");
    }
  }




  // async loginform(req,res){
  //     try{
  //             res.render("patientlogin");
  //     }
  //     catch(error){
  //         res.status(errorCode.internalServerError).json({
  //             Message:"Internal server error.....",
  //             Error:error.message
  //         })
  //     }
  // }

  async login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      req.flash('error', 'All fields are required.');
      return res.redirect('/patient/auth');
    }

    const user = await useradmin.findOne({ email });

    if (!user) {
      req.flash('error', 'No such user exists...');
      return res.redirect('/patient/auth');
    }

    if (!user.is_verified) {
      req.flash('error', 'Your account is not verified yet.');
      return res.redirect('/patient/auth');
    }

    if (user.role !== 'patient') {
      req.flash('error', 'Unauthorized access');
      return res.redirect('/patient/auth');
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      req.flash('error', 'Password does not match');
      return res.redirect('/patient/auth');
    }

    const accesstoken = jwt.sign({
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role
    }, process.env.Patient_Secret_Key, { expiresIn: "2h" });

    const refreshToken = jwt.sign(
      { _id: user._id },
      process.env.REFRESH_TOKEN_SECRET,
      { expiresIn: '7d' }
    );

    res.cookie('token', accesstoken, {
      httpOnly: true,
      maxAge: 15 * 60 * 1000
    });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    req.flash('success', 'Login successful');
    return res.redirect('/patient/home'); 
  } catch (error) {
    console.error("Login error:", error);
  }
}



  async logout(req, res) {
    try {
      res.clearCookie('refreshToken');
      res.clearCookie('token');
      req.flash('success', 'Logged out successfully');
      res.redirect('/patient/auth');
    } catch (error) {
      res.status(500).json({
        message: 'Internal server error',
        error: error.message,
      });
    }
  }



  async homepage(req, res) {
    try {
      const user = await useradmin.findById(req.user._id);

      const doctors = await doctor.find(); 

      res.render("patient/homepage", {
        user,
        doctors,
        success: req.flash("success"),
        error: req.flash("error")
      });
    } catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      });
    }
  }




  async editprofile(req, res) {
    const profilePath = req.file?.path || " ";
    try {
      const { Newname, newphone, email } = req.body;
      const emailexists = await useradmin.findOne({ email: email });
      if (!emailexists) {
        removefile(profilePath);
        req.flash('error', 'email already exists');
        res.redirect('ejs/patient/edit-profile')
      }

      const updateData = await useradmin.findOneAndUpdate({ email: req.user.email }, {

        phone: newphone,
        name: Newname
      }, {
        new: true
      });
      if (req.file) {
        if (emailexists.image) removefile(emailexists.image);
        updateData.image = req.file.path;
        await updateData.save();
      }

      req.flash('success', 'user updated successfully...');
      res.redirect('/patient/profile')
    }
    catch (error) {
      removefile(profilePath);
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
  }


  async updatepasswordform(req, res) {
    try {
      const user = await useradmin.findById(req.user._id);

      res.render("patient/updatepassword", {
        user,
        success: req.flash("success"),
        error: req.flash("error")
      });
    } catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      });
    }
  }
  async updatepassword(req, res) {
    try {
      const { password } = req.body;
      const userId = req.user._id;

      if (!password) {
        req.flash('error', 'password doesnt match...');
        res.redirect('/patient/profile');
      }


      const hashedPassword = await bcrypt.hash(password, 10)
      await useradmin.findByIdAndUpdate(userId, { password: hashedPassword });

      req.flash('success', 'password updated successfully......');
      res.redirect('/patient/profile');
    }
    catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      })
    }
  }

  async profilepage(req, res) {
    try {
      const user = await useradmin.findById(req.user._id);

      res.render("patient/profile", {
        user,
        success: req.flash("success"),
        error: req.flash("error")
      });
    } catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      });
    }

  }

  async aboutpage(req, res) {
    try {
      const user = await useradmin.findById(req.user._id);

      res.render("patient/about", {
        user,
        success: req.flash("success"),
        error: req.flash("error")
      });
    } catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      });
    }

  }

  async treatmentpage(req, res) {
    try {
      const user = await useradmin.findById(req.user._id);

      res.render("patient/treatment", {
        user,
        success: req.flash("success"),
        error: req.flash("error")
      });
    } catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      });
    }

  }


  async contactpage(req, res) {
    try {
      const user = await useradmin.findById(req.user._id);

      res.render("patient/contact", {
        user,
        success: req.flash("success"),
        error: req.flash("error")
      });
    } catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      });
    }

  }

  async servicepage(req, res) {
    try {
      const user = await useradmin.findById(req.user._id);

      res.render("patient/service", {
        user,
        success: req.flash("success"),
        error: req.flash("error")
      });
    } catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      });
    }

  }


  // Show all available doctors with optional filters
  // async renderDoctorDirectory(req, res) {
  //   try {
  //     const { specialization, city, date } = req.query;

  //     const matchStage = {
  //       isavailable: true
  //     };

  //     if (specialization) matchStage["doctor.specialization"] = specialization;
  //     if (city) matchStage["doctor.city"] = city;

  //     const allDoctors = await avaibaility.aggregate([
  //       {
  //         $lookup: {
  //           from: "doctors",
  //           localField: "doctorId",
  //           foreignField: "_id",
  //           as: "doctor"
  //         }
  //       },
  //       { $unwind: "$doctor" },
  //       { $match: matchStage },
  //       {
  //         $project: {
  //           day: 1,
  //           location: 1,
  //           sessions: 1,
  //           isavailable: 1,
  //           "doctor.name": 1,
  //           "doctor.email": 1,
  //           "doctor.specialization": 1,
  //           "doctor.city": 1,
  //           "doctor.phone": 1
  //         }
  //       }
  //     ]);

  //     const specializations = await doctor.distinct("specialization");
  //     const cities = await doctor.distinct("city");

  //     res.render("patient/available-doctors", {
  //       doctors: allDoctors,
  //       user: req.user,
  //       specializations,
  //       cities,
  //       selectedSpecialization: specialization || "",
  //       selectedCity: city || "",
  //       selectedDate: date || "",
  //       success: req.flash("success"),
  //       error: req.flash("error")
  //     });

  //   } catch (error) {
  //     console.error("Error in renderDoctorDirectory:", error);
  //     res.status(500).send("Internal Server Error");
  //   }
  // }


  // All doctors
  // async renderAllDoctors(req, res) {
  //   try {
  //    const all_doctors = await doctor.aggregate([  {
  //       $project: {
  //         name: 1,
  //         profileimage: 1,
  //         specialization: 1,
  //         qualification: 1,
  //         isavailable: 1
  //       }
  //     }
  //   ]);

  //     res.render("patient/doctors/all_doctors", {
  //       user: req.user,
  //       doctors: all_doctors,
  //       // profileimage: all_doctors.profileimage || "",
  //       message: req.flash("success"),
  //       error: req.flash("error")
  //     });
  //   } catch (error) {
  //     req.flash("error", "Failed to load all doctors.");
  //     res.redirect("/patient/home");
  //   }
  // };

  async renderAllDoctors(req, res) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = 6;
      const skip = (page - 1) * limit;

      const total = await doctor.countDocuments();
      const all_doctors = await doctor.aggregate([
        {
          $project: {
            name: 1,
            profileimage: 1,
            specialization: 1,
            qualification: 1,
            isavailable: 1,
            experience: 1
          }
        },
        { $skip: skip },
        { $limit: limit }
      ]);

      const totalPages = Math.ceil(total / limit);

      res.render("patient/doctors/all_doctors", {
        user: req.user,
        doctors: all_doctors,
        currentPage: page,
        totalPages,
        message: req.flash("success"),
        error: req.flash("error")
      });
    } catch (error) {
      console.log("Error rendering doctors:", error);
      req.flash("error", "Failed to load all doctors.");
      res.redirect("/patient/home");
    }
  }

  async renderDoctorDetails(req, res) {
    try {
      const id = req.params.id;
      const found = await doctor.findById(id).select("-password");
      if (!found) {
        req.flash("error", "Doctor not found");
        return res.redirect("/patient/doctors");
      }

      res.render("patient/doctors/doctor_details", {
        doctor: found,
        user: req.user,
      });
    } catch (err) {
      console.error("Error loading doctor detail:", err);
      req.flash("error", "Something went wrong.");
      res.redirect("/patient/doctors");
    }
  }




  // Available doctors only
  async renderAvailableDoctors(req, res) {
    try {
      const { city, specialization } = req.query;

      const matchStage = {
        isavailable: true,
      };

      if (city) matchStage["doctor.city"] = city;
      if (specialization) matchStage["doctor.specialization"] = { $in: [specialization] };

      const doctors = await avaibaility.aggregate([
        {
          $lookup: {
            from: "doctors",
            localField: "doctorId",
            foreignField: "_id",
            as: "doctor",
          },
        },
        { $unwind: "$doctor" },
        { $match: matchStage },
        {
          $project: {
            _id: 1,
            day: 1,
            location: 1,
            sessions: 1,
            isavailable: 1,
            "doctor.name": 1,
            "doctor.email": 1,
            "doctor.specialization": 1,
            "doctor.city": 1,
            "doctor.phone": 1,
            "doctor.profileimage": 1,
            "doctor._id": 1,
          },
        },
      ]);

      // Get all unique specializations and cities
      const filtersData = await doctor.aggregate([
        {
          $match: { isapproved: true, isverified: true }
        },
        {
          $group: {
            _id: null,
            cities: { $addToSet: "$city" },
            specializations: { $addToSet: "$specialization" }
          }
        },
        {
          $project: {
            cities: 1,
            specializations: {
              $reduce: {
                input: "$specializations",
                initialValue: [],
                in: { $setUnion: ["$$value", "$$this"] }
              }
            }
          }
        }
      ]);

      const filters = filtersData[0] || { cities: [], specializations: [] };

      res.render("patient/doctors/available-doctors", {
        doctors,
        user: req.user,
        filters,
        selectedCity: city || "",
        selectedSpecialization: specialization || ""
      });
    } catch (err) {
      console.error(err);
      res.status(500).send("Error loading available doctors");
    }
  }


  // GET /patient/appointments/:id
  // async bookAppointmentForm(req, res) {
  //  try {
  //     const id = req.params.id;

  //     if (!mongoose.Types.ObjectId.isValid(id)) {
  //       return res.status(400).send("Invalid availability ID");
  //     }

  //     const availability = await avaibaility.aggregate([
  //       {
  //         $match: { _id: new mongoose.Types.ObjectId(id), isavailable: true }
  //       },
  //       {
  //         $lookup: {
  //           from: "doctors",
  //           localField: "doctorId",
  //           foreignField: "_id",
  //           as: "doctor"
  //         }
  //       },
  //       { $unwind: "$doctor" },
  //       {
  //         $project: {
  //           _id: 1,
  //           day: 1,
  //           location: 1,
  //           sessions: 1,
  //           "doctor.name": 1,
  //           "doctor.specialization": 1
  //         }
  //       }
  //     ]);

  //     if (!availability.length) {
  //       return res.status(404).send("Doctor availability not found or not available.");
  //     }

  //     res.render("patient/doctors/book-appointment", {
  //       availability: availability[0],
  //       user: req.user
  //     });

  //   } catch (err) {
  //     console.error(err);
  //     res.status(500).send("Error loading appointment form");
  //   }
  // }


  async bookAppointmentForm(req, res) {
    try {
      const id = req.params.id;

      // Validate ID before using it
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).send("Invalid availability ID");
      }

      const availability = await avaibaility.aggregate([
        {
          $match: {
            _id: new mongoose.Types.ObjectId(id),
            isavailable: true
          }
        },
        {
          $lookup: {
            from: "doctors",
            localField: "doctorId",
            foreignField: "_id",
            as: "doctor"
          }
        },
        { $unwind: "$doctor" },
        {
          $project: {
            _id: 1,
            day: 1,
            location: 1,
            sessions: 1,
            "doctor.name": 1,
            "doctor.specialization": 1
          }
        }
      ]);

      if (!availability.length) {
        return res.status(404).send("Doctor availability not found or not available.");
      }

      // 🔥 Fetch full user with phone number
      const fullUser = await useradmin.findById(req.user._id).lean();

      res.render("patient/doctors/book-appointment", {
        availability: availability[0],
        user: fullUser

      });
      console.log('User data:', req.user);


    } catch (err) {
      console.error(err);
      res.status(500).send("Error loading appointment form");
    }
  }



  async appointment(req, res) {
    try {
      const availabilityId = req.params.id;

      // Validate ID
      if (!mongoose.Types.ObjectId.isValid(availabilityId)) {
        return res.status(400).send("Invalid availability ID");
      }

      // Find availability
      const availability = await avaibaility.findById(availabilityId);

      if (!availability || !availability.isavailable) {
        return res.status(404).send("Doctor is not available");
      }


      const { timeslot, reason, date } = req.body;
      if (!timeslot || !reason || !date) {
        return res.status(400).send("All fields are required");
      }

      // Check for past date
      const selectedDate = new Date(date);
      if (selectedDate < new Date().setHours(0, 0, 0, 0)) {
        return res.status(403).send("You cannot book a past date");
      }

      // Create appointment
      const appointment = await AppointmentModel.create({
        patientId: req.user._id,
        doctor_availableId: availability._id,
        timeSlot: timeslot,
        reason: reason,
        date: selectedDate,
        status: "pending"
      });

      console.log("Appointment created:", appointment._id);

      // Fetch full appointment details
      const appointmentDetails = await AppointmentModel.aggregate([
        { $match: { _id: appointment._id } },
        {
          $lookup: {
            from: "avaibilities",
            localField: "doctor_availableId",
            foreignField: "_id",
            as: "availability"
          }
        },
        { $unwind: "$availability" },
        {
          $lookup: {
            from: "doctors",
            localField: "availability.doctorId",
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
            "availability.day": 1,
            "availability.location": 1,
            "doctor.name": 1,
            "doctor.email": 1,
            "doctor.phone": 1,
            "doctor.specialization": 1
          }
        }
      ]);

      // Send email
      await sendMail({
        to: req.user.email,
        subject: "Appointment Confirmation",
        html: `
          <h2>Appointment Confirmed</h2>
          <p>Dear ${req.user.name},</p>
          <p>Your appointment with <strong>Dr. ${appointmentDetails[0].doctor.name}</strong> has been booked successfully.</p>
          <p><strong>Date:</strong> ${appointmentDetails[0].date.toDateString()}</p>
          <p><strong>Time:</strong> ${appointmentDetails[0].timeSlot}</p>
          <p><strong>Location:</strong> ${appointmentDetails[0].availability.location}</p>
          <p>We will see you soon!</p>
        `
      });


      // await sendMail({
      //   to: req.user.email,
      //   subject: "Appointment Confirmation",
      //   type: "appointment-confirmation",
      //   data: {
      //     patientName: req.user.name,
      //     doctorName: appointmentDetails[0].doctor.name,
      //     date: new Date(appointmentDetails[0].date).toDateString(),
      //     time: appointmentDetails[0].timeSlot,
      //     location: appointmentDetails[0].availability.location,
      //     specialization: appointmentDetails[0].doctor.specialization,
      //     reason: appointmentDetails[0].reason || "N/A"
      //   }
      // });


      // Success redirect or flash
      res.render("patient/doctors/appointment-success", {
        appointment: appointmentDetails[0],
        user: req.user
      });

    } catch (err) {
      console.error(" Error booking appointment:", err);
      res.status(500).send("Something went wrong while booking the appointment");
    }
  }




  async all_appointments(req, res) {
    try {
      const allappointments = await AppointmentModel.aggregate([
        {
          $match: {
            patientId: new mongoose.Types.ObjectId(req.user._id)
          }
        },
        {
          $lookup: {
            from: "avaibilities", // correct collection name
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
            "avaibility.day": 1,
            "avaibility.location": 1,
            "doctor.name": 1,
            "doctor.email": 1,
            "doctor.phone": 1,
            "doctor.specialization": 1
          }
        }
      ]);

      res.render("patient/doctors/appointments", {
        appointments: allappointments,
        user: req.user
      });
    } catch (error) {
      console.error(" Error loading appointments:", error);
      res.status(500).send("Error occurred while fetching appointments.");
    }
  }


  async cancel_appointment(req, res) {
    try {
      const { id } = req.params;
      const found = await AppointmentModel.findById(id);

      if (!found) {
        req.flash("error", "Appointment not found");
        return res.redirect("/patient/appointments/all");
      }

      if (["cancelled", "completed"].includes(found.status)) {
        req.flash("error", "Appointment is already completed or cancelled");
        return res.redirect("/patient/appointments/all");
      }

      found.status = "cancelled";
      await found.save();

      req.flash("success", "Appointment cancelled successfully");
      res.redirect("/patient/appointments/all");
    } catch (err) {
      console.error(err);
      req.flash("error", "Failed to cancel appointment");
      res.redirect("/patient/appointments/all");
    }
  }



  async delete_appointment(req, res) {
    try {
      const { id } = req.params;
      const found = await AppointmentModel.findById(id);

      if (!found) {
        req.flash("error", "Appointment not found");
        return res.redirect("/patient/appointments/all");
      }

      if (found.status !== "cancelled") {
        req.flash("error", "Please cancel the appointment before deleting");
        return res.redirect("/patient/appointments/all");
      }

      await AppointmentModel.findByIdAndDelete(id);
      req.flash("success", "Appointment deleted successfully");
      res.redirect("/patient/appointments/all");
    } catch (err) {
      console.error(err);
      req.flash("error", "Failed to delete appointment");
      res.redirect("/patient/appointments/all");
    }
  }




}

module.exports = new PatientEjsController();