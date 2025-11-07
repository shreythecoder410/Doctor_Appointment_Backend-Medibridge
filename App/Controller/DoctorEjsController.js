const errorCode = require("../Helper/http_status_code");
const { registermail, forgotmail } = require("../Utils/mailer");
const { removefile } = require("../Utils/fileutils");
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken")
const bcrypt = require("bcrypt")
const mongoose = require("mongoose")
const validatedoctorform = require("../Validation/DoctorRegister_Validation")
const doctor = require("../Model/DoctorModel");
const medicareotp = require("../Model/DoctorOtpmodel");
const verified_doctor = require("../Model/Verified_doctor");
const statusCode = require("../Helper/http_status_code");
const useradmin = require("../Model/UserModel");
const avaibility = require("../Model/Avaibility_Schema")
const appointment = require("../Model/appointment_Schema")
const { avaibilityvalidation } = require("../Validation/availabilityValidation")

const EmailVerification = require("../Model/DoctorOtpmodel");
const { log } = require("console");


// async function resend_otp(email) {
//   const otp = Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit OTP
//   const hashedOtp = await bcrypt.hash(otp, 10);

//   await EmailVerification.create({ email, otp: hashedOtp }); // Save OTP
//   await registermail(email, otp); // Send email
// }


async function resend_otp(email) {
  const otp = Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit OTP
  const hashedOtp = await bcrypt.hash(otp, 10);

  const record = await EmailVerification.create({ email, otp: hashedOtp });
  console.log("New OTP created at:", record.createdAt);
  console.log("Plain OTP sent to user (for testing):", otp); 

  await registermail(email, otp);
}



class DoctorEjsController {

  // Render Register form
  async registerform(req, res) {
    try {
      res.render("doctor/doctorregister")
    }
    catch (error) {
      res.status(500).json({
        Message: "Error ocucured............",
        Error: error.message
      })
    }

  }


  // Register Controller .....................
  async doctoregister(req, res) {
    const profilePath = req?.files?.profileimage?.[0]?.path || null;
    const degreePath = req?.files?.degree?.[0]?.path || null;
    try {
      const { name, email, password, phone, city, address, experience } = req.body;

      const array_of_specialization = Array.isArray(req.body.specialization)
        ? req.body.specialization
        : [req.body.specialization];

      const array_of_board = Array.isArray(req.body.board)
        ? req.body.board
        : [req.body.board];

      const fixedbody = {
        ...req.body,
        specialization: array_of_specialization,
        board: array_of_board,
        profileimage: profilePath,
        degree: degreePath,
      };


      const { error, value } = validatedoctorform.validate(fixedbody);
      if (error) {
        removefile(profilePath);
        removefile(degreePath);
        console.log(error);
        req.flash('error', 'Error occured ');
        res.redirect('/doctor/register');
      }

      const emailexists = await doctor.findOne({ email: value.email });
      if (emailexists) {
        removefile(profilePath);
        removefile(degreePath);
        req.flash('error', 'Email already exists');
        res.redirect('/doctor/register');
      }


      const hashpassword = await bcrypt.hash(password, 10);

      const doctor_user = await doctor.create({
        name: value.name,
        email: value.email,
        phone: value.phone,
        password: hashpassword,
        profileimage: value.profileimage,
        degree: value.degree,
        city: value.city,
        address: value.address,
        specialization: array_of_specialization,
        board: array_of_board,
        experience: value.experience
      });
      await doctor_user.save()

      console.log(doctor_user);

      const otp = Math.floor(120000 + Math.random() * 360000).toString();
      registermail(email, otp);
      const hashedPassword = await bcrypt.hash(otp, 10);

      const ot = await medicareotp.create({
        email: email,
        otp: hashedPassword
      })

      console.log(ot);

      req.flash('success', 'Email registration done successfully and email verification otp send to your mail');
      res.redirect('/doctor/verify-email');


    }
    catch (error) {
      removefile(profilePath);
      removefile(degreePath);
      res.status(500).json({
        Message: "Error ocucured............",
        Error: error.message
      })
    }
  }

  //Render Email-Verification form
  async emailverificationform(req, res) {
    try {
      res.render("doctor/email-verification")
    }
    catch (error) {
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
  }


  // Email-Verification Controller..................

  async doctoremailverification(req, res) {
    try {
      const { email, otp } = req.body;

      const emailexists = await doctor.findOne({ email });
      if (!emailexists) {
        req.flash('error', 'Email does not exist');
        return res.redirect('/doctor/verify-email');
      }

      if (emailexists.isverified && !emailexists.isapproved) {
        req.flash('error', 'Email already verified. Awaiting admin approval.');
        return res.redirect('/doctor/approval-pending');
      }

      if (emailexists.isverified && emailexists.isapproved) {
        req.flash('success', 'You are already verified and approved. Please login.');
        return res.redirect('/doctor/login');
      }

      const recentotp = await medicareotp.findOne({ email }).sort({ createdAt: -1 });
      if (!recentotp) {
        req.flash('error', 'OTP expired or not found');
        return res.redirect('/doctor/verify-email');
      }

      const now = new Date();
      const otpAge = (now - recentotp.createdAt) / 1000;
      if (otpAge > 300) {
        await medicareotp.deleteMany({ email });
        req.flash('error', 'OTP expired. Please request a new one.');
        return res.redirect('/doctor/verify-email');
      }

      const isOtp = await bcrypt.compare(otp, recentotp.otp);
      if (!isOtp) {
        req.flash('error', 'Invalid OTP. Please try again.');
        return res.redirect('/doctor/verify-email');
      }

      emailexists.isverified = true;
      await emailexists.save();
      await medicareotp.deleteMany({ email });

      req.flash('success', 'Email verified! Please wait for admin approval.');
      return res.redirect('/doctor/approval-pending');
    } catch (error) {
      console.error("OTP verification error:", error.message);
      return res.status(500).json({
        Message: "Internal Server Error",
        Error: error.message
      });
    }
  }

  // Render ResendOTP Form

  async resendotpform(req, res) {
    try {

      res.render("doctor/resendotp");
    }
    catch (error) {
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
  }


  // ResendOTP Cntroller............................

  async resendotp(req, res) {
    try {
      const { email } = req.body;

      await resend_otp(email); //Ensure OTP is regenerated and sent

      req.flash('success', 'OTP resent to your email. Please check your inbox.');
      res.redirect('/doctor/verify-email');
    } catch (error) {
      console.error('Error resending OTP:', error);
      res.status(500).json({
        Message: "Error occurred while resending OTP",
        Error: error.message
      });
    }
  }

  // Render Approval_pending Form

  async approvalPendingPage(req, res) {
    try {
      res.render("doctor/approval_pending", {
        title: "Approval Pending",
        user: req.user || null,
        success: req.flash("success"),
        error: req.flash("error"),
      });
    } catch (error) {
      console.log("Render error:", error.message);
      return res.status(500).json({
        message: "Render Error",
        error: error.message,
      });
    }
  }


  // Render Login Form
  async loginform(req, res) {
    try {

      res.render("doctor/doctorlogin");
    }
    catch (error) {
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
  }

  // Login Controller...............................
  async login(req, res) {
    try {
      // admin approval is required here....
      const { email, password } = req.body;
      const emailexists = await doctor.findOne({ email: email });
      if (!emailexists) {
        req.flash('error', "Email does not exist")
        res.redirect('/doctor/register');
      }

      if (emailexists.role !== 'doctor') {

        req.flash('error', "Unauthorized access")
        res.redirect('/doctor/login');
      }
      //rejected doctors here
      if (emailexists.isrejected) {
        req.flash('error', "Your account has been rejected by the admin. Contact support for help.");
        return res.redirect('/doctor/login');
      }

      if (emailexists.isverified === false) {
        resend_otp(emailexists.email)
        req.flash('error', "Please verify your otp first send to your mail")
        res.redirect('/doctor/verify-email');
      }

      const isMatch = await bcrypt.compare(password, emailexists.password);

      if (!isMatch) {
        req.flash('error', "Invalid Password");
        res.redirect('/doctor/login');
      }

      const alreadyexists = await verified_doctor.findOne({ doctor_id: emailexists.id })

      if (!alreadyexists) {
        await verified_doctor.create({
          doctor_id: emailexists.id
        });
        console.log("created");

      }
      else {
        console.log("Not created.....");

      }



      //     const isverified =await verified_doctor.findOne({doctor_id:emailexists.id});
      //     if (isverified.isverified === false) {
      //   return res.status(402).render('doctorviews/approval_pending');
      // }

      if (!emailexists.isapproved) {
        return res.status(402).render('doctor/approval_pending');
      }



      const payload = {
        id: emailexists.id,
        name: emailexists.name,
        email: emailexists.email,
        phone: emailexists.phone,
        specialization: emailexists.specialization,
        role: emailexists.role,
        profileimage: emailexists.profileimage,
        Valid: "Special admin validation done here"
      }
      const accesstoken = jwt.sign(payload, process.env.Doctor_Secret_key, { expiresIn: "2h" });

      const refreshToken = jwt.sign({ _id: emailexists.id }, process.env.REFRESH_TOKEN_SECRET, { expiresIn: '7d' });

      res.cookie('token', accesstoken, { httpOnly: true, maxAge: 15 * 60 * 1000 });
      res.cookie('refreshToken', refreshToken, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });


      req.flash('success', 'login successfully');
      res.redirect('/doctor/home');

    }

    catch (error) {
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }

  }

  // Render ForgetPassword Form 
  // async forget_passwordform(req, res) {
  //   try {

  //     res.render("doctor/resetpassword")
  //   }
  //   catch (error) {
  //     res.status(500).json({
  //       Message: "Error ocucured....",
  //       Error: error.message
  //     })
  //   }

  // }

  async forget_passwordform(req, res) {
    try {
      res.render("doctor/forgetpassword", {
        error: req.flash('error'),
        success: req.flash('success'),
      });
    } catch (error) {
      res.status(500).json({ Message: "Error occurred....", Error: error.message });
    }
  }


  //ForgetPassword Controller..........................

  async forget_password(req, res) {
    try {
      const { email } = req.body;
      const emailexists = await doctor.findOne({ email });
      if (!emailexists) {
        req.flash('error', 'Email not found');
        return res.redirect('/doctor/register');
      }

      const otp = Math.floor(120000 + Math.random() * 190000).toString();
      const hashotp = await bcrypt.hash(otp, 10);
      await medicareotp.create({ email, otp: hashotp });

      forgotmail(email, otp);
      req.flash('success', 'OTP sent to your email');

      res.redirect(`/doctor/verify-reset-otp?email=${email}`);


    } catch (error) {
      res.status(500).json({ Message: "Error occurred....", Error: error.message });
    }
  }


  // Render the verify OTP page with email in context
  async verify_reset_otp_form(req, res) {
    try {
      const { email } = req.query;

      if (!email) {
        req.flash("error", "Email is required for OTP verification.");
        return res.redirect("/doctor/forgot-password");
      }

      res.render("doctor/verifyresetotp", {
        email,
        error: req.flash('error'),
        success: req.flash('success'),
      });

    } catch (error) {
      res.status(500).json({
        Message: "Error occurred....",
        Error: error.message,
      });
    }
  }


  //Verify_reset_OTP COntroller.....................

  async verify_reset_otp(req, res) {
    try {
      const { email, otp } = req.body;
      const recentotp = await medicareotp.findOne({ email }).sort({ createdAt: -1 });

      if (!recentotp) {
        req.flash('error', 'OTP expired or not sent');
        return res.redirect('/doctor/forgot-password');
      }

      const isOtpMatch = await bcrypt.compare(otp, recentotp.otp);
      if (!isOtpMatch) {
        req.flash('error', 'Invalid OTP');
        return res.render("doctor/verifyresetotp", { email, error: "Invalid OTP", success: "" });
      }

      // OTP is valid, go to reset password page
      res.render("doctor/resetpassword", { email, error: "", success: "" });

    } catch (error) {
      res.status(500).json({ Message: "Error occurred....", Error: error.message });
    }
  }


  //Render ResetPassword Form

  async reset_passwordform(req, res) {
    try {
      res.render("doctor/resetpassword")

    }
    catch (error) {
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
  }

  // ResetPassword Controller...............................
  // async reset_password(req, res) {
  //   try {
  //     const { email, password, confirmpassword, otp } = req.body;
  //     const emailexists = await doctor.findOne({ email: email });
  //     if (!emailexists) {
  //       req.flash('error', 'Email not found');
  //       res.redirect('/doctor/reset-password');
  //     }

  //     const recentotp = await medicareotp.findOne({ email }).sort({ createdAt: -1 });
  //     if (!recentotp) {
  //       req.flash('error', 'Bo otp sent to your mail or expired....');
  //       res.redirect('/doctor/forgot-password');
  //     }
  //     const isOtpMatch = await bcrypt.compare(otp, recentotp.otp);

  //     if (!isOtpMatch) {
  //       resend_otp(emailexists.email)
  //       req.flash('error', 'Otp does not match.... and go and check it again resent it to you');
  //       res.redirect('/doctor/reset-password');
  //     }

  //     if (password !== confirmpassword) {
  //       req.flash('error', 'Match both the password........');
  //       res.redirect('/doctor/reset-password');
  //     }

  //     const hashpassword = await bcrypt.hash(password, 10);
  //     await doctor.findByIdAndUpdate(emailexists.id, {
  //       password: hashpassword
  //     }, {
  //       new: true
  //     });

  //     await medicareotp.deleteMany({ email: email });//deleted

  //     req.flash('success', 'Password reset done successfully....');
  //     res.redirect('/doctor/login');
  //   }
  //   catch (error) {
  //     res.status(500).json({
  //       Message: "Error ocucured....",
  //       Error: error.message
  //     })
  //   }
  // }

  async reset_password(req, res) {
    try {
      const { email, password, confirmpassword } = req.body;

      const user = await doctor.findOne({ email });
      if (!user) {
        req.flash('error', 'Email not found');
        return res.redirect('/doctor/forgot-password');
      }

      if (password !== confirmpassword) {
        return res.render("doctor/resetpassword", {
          email,
          error: "Passwords do not match",
          success: "",
        });
      }

      const hashpassword = await bcrypt.hash(password, 10);
      await doctor.findByIdAndUpdate(user._id, { password: hashpassword });

      await medicareotp.deleteMany({ email });

      req.flash('success', 'Password reset successfully');
      res.redirect('/doctor/login');
    } catch (error) {
      res.status(500).json({ Message: "Error occurred....", Error: error.message });
    }
  }


  // Home Controller.............................
  async home(req, res) {
    try {
      const doc = await doctor.findOne({ email: req.user.email });

      res.render("doctor/homepage", {
        user: {
          name: doc.name,
          email: doc.email,
          phone: doc.phone,
          specialization: doc.specialization,
          role: doc.role,
          profileimage: doc.profileimage
        },
        Valid: "Special admin validation done here"
      });

    } catch (error) {
      res.status(500).json({
        Message: "Error occurred....",
        Error: error.message
      });
    }
  }



  async aboutpage(req, res) {
    try {
      const user = await doctor.findById(req.user._id);

      res.render("doctor/about", {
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
      const user = await doctor.findById(req.user._id);

      res.render("doctor/treatment", {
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
      const user = await doctor.findById(req.user._id);

      res.render("doctor/contact", {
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
      const user = await doctor.findById(req.user._id);

      res.render("doctor/service", {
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


  //Logout Controller...........................
  async logout(req, res) {
    try {
      res.clearCookie('refreshToken');
      res.clearCookie('token');
      req.flash('success', 'Logged out successfully');
      res.redirect('/doctor/login');
    } catch (error) {
      res.status(500).json({
        message: 'Internal server error',
        error: error.message,
      });
    }
  }

  //  Render UpdatePassword Form(logged in)
  async updatepasswordform(req, res) {
    try {
      res.render('doctor/updatepassword', {
        user: req.user, // or req.session.user if using sessions
        success: req.flash('success'),
        error: req.flash('error')
      });

    }
    catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      })
    }
  }


  //UpdatePassword Controller(logged in)..........................
  async updatepassword(req, res) {
    try {
      const { password } = req.body;
      const userId = req.user._id;

      if (!password) {
        req.flash('error', 'Please fullfil the password...');
        res.redirect('/doctor/profile');
      }


      const hashedPassword = await bcrypt.hash(password, 10)
      await doctor.findByIdAndUpdate(userId, { password: hashedPassword });

      req.flash('success', 'password updated successfully......');
      res.redirect('/doctor/profile');
    }
    catch (error) {
      res.status(errorCode.internalServerError).json({
        Message: "Internal server error.....",
        Error: error.message
      })
    }
  }

  // Show Profile Controller.......................
  // async profilePage(req, res) {
  //   try {
  //     const doctorData = await doctor.findById(req.user._id);

  //     if (!doctorData) {
  //       req.flash("error", "Doctor not found");
  //       return res.redirect("/doctor/login"); // or send a 404 or fallback route
  //     }

  //     res.render("doctor/profile", {
  //       doctor: doctorData,
  //       profileimage: doctorData.image || "",
  //       success: req.flash("success"),
  //       error: req.flash("error"),
  //       user: doctorData
  //     });
  //   } catch (error) {
  //     console.error("Error loading doctor profile:", error);
  //     res.status(500).json({
  //       message: "Internal Server Error",
  //       error: error.message
  //     });
  //   }
  // }

  async profilePage(req, res) {
    try {
      const doctorData = await doctor.findById(req.user._id);

      if (!doctorData) {
        req.flash("error", "Doctor not found");
        return res.redirect("/doctor/login");
      }

      res.render("doctor/profile", {
        doctor: doctorData,
        profileimage: doctorData.profileimage || "", 
        success: req.flash("success"),
        error: req.flash("error"),
        user: doctorData
      });
    } catch (error) {
      console.error("Error loading doctor profile:", error);
      res.status(500).json({
        message: "Internal Server Error",
        error: error.message
      });
    }
  }



  //Edit Profile Controller......................
  async editprofile(req, res) {
    const profilePath = req?.files?.profileimage?.[0].path || " ";
    try {
      const { Newname, newphone, email } = req.body;
      const emailexists = await doctor.findOne({ email: email });
      if (!emailexists) {
        removefile(profilePath);
        req.flash('error', 'email already exists');
        res.redirect('ejs/doctor/edit-profile')
      }

      const updateData = await doctor.findOneAndUpdate({ email: req.user.email }, {

        phone: newphone,
        name: Newname
      }, {
        new: true
      });
      if (req.files && req.files.profileimage && req.files.profileimage.length > 0) {
        if (emailexists.profileimage) removefile(emailexists.profileimage);
        updateData.profileimage = profilePath;
        await updateData.save();
      }

      req.flash('success', 'user updated successfully...');
      res.redirect('/doctor/profile')
    }
    catch (error) {
      removefile(profilePath);
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
  }


  // Render All Doctors..In doctors views.....................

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

      res.render("doctor/doctor-itself/all_doctors", {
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
      res.redirect("/doctor/home");
    }
  }

  // Render availability form
  async renderAvailabilityForm(req, res) {
    try {
      const doctorData = await doctor.findById(req.user.id);
      if (!doctorData) {
        req.flash('error', 'Doctor not found');
        return res.redirect('/doctor/login');
      }

      res.render('doctor/doctor-itself/availability-form', {
        doctor: doctorData,
        user: doctorData,
        success: req.flash('success'),
        error: req.flash('error'),
      });
    } catch (err) {
      req.flash('error', 'Internal server error');
      res.redirect('/doctor/availability-create');
    }
  }

  // Handle form submission
  // async createAvailability(req, res) {
  //   try {
  //     const doctorData = await doctor.findById(req.user.id);
  //     if (!doctorData) {
  //       req.flash('error', 'Doctor not found');
  //       return res.redirect('/doctor/login');
  //     }

  //     const { error, value } = avaibilityvalidation.validate(req.body);
  //     if (error) {
  //       req.flash('error', error.details[0].message);
  //       return res.redirect('/doctor/availability-create');
  //     }

  //     const available = new avaibility({
  //       doctorId: doctorData._id,
  //       day: value.day,
  //       sessions: value.sessions,
  //       location: value.location,
  //     });

  //     await available.save();

  //     req.flash('success', 'Availability schedule created successfully!');
  //     res.redirect('/doctor/availability-list');
  //   } catch (err) {
  //     console.log(err);
  //     req.flash('error', 'Something went wrong');
  //     res.redirect('/doctor/availability-create');
  //   }
  // }


  async createAvailability(req, res) {
    try {
      const doctorData = await doctor.findById(req.user.id);
      if (!doctorData) {
        req.flash('error', 'Doctor not found');
        return res.redirect('/doctor/login');
      }

      const { day, location, tags, times } = req.body;

      // Combine tags[] and times[] into sessions[]
      let sessions = [];
      if (Array.isArray(tags) && Array.isArray(times)) {
        for (let i = 0; i < tags.length; i++) {
          const timeArray = times[i]
            .split(',')
            .map(t => t.trim())
            .filter(Boolean); // removes empty strings
          sessions.push({ tag: tags[i], times: timeArray });
        }
      } else {
        // Single input fallback
        const timeArray = typeof times === 'string' ? times.split(',').map(t => t.trim()) : [];
        sessions = [{ tag: tags, times: timeArray }];
      }

      // Validate after transforming
      const { error, value } = avaibilityvalidation.validate({
        day,
        location,
        sessions,
      });

      if (error) {
        req.flash('error', error.details[0].message);
        return res.redirect('/doctor/availability-create');
      }

      const available = new avaibility({
        doctorId: doctorData._id,
        day: value.day,
        location: value.location,
        sessions: value.sessions,
      });

      await available.save();

      console.log('Request Body:', req.body);


      req.flash('success', 'Availability schedule created successfully!');
      res.redirect('/doctor/availability-list');
    } catch (err) {
      console.error('Error in createAvailability:', err);
      req.flash('error', 'Something went wrong');
      res.redirect('/doctor/availability-create');
    }
  }


  // Add this inside DoctorEjsController.js
  async listAvailabilities(req, res) {
    try {
      const doc = await doctor.findById(req.user.id);
      if (!doc) {
        req.flash("error", "Doctor not found");
        return res.redirect("/doctor/login");
      }

      const available = await avaibility.aggregate([
        { $match: { doctorId: doc._id } },
        {
          $project: {
            createdAt: 1,
            day: 1,
            location: 1,
            sessions: 1,
            isavailable: 1
          }
        }
      ]);

      res.render("doctor/doctor-itself/availability-list", {
        doctor: doc,
        user: doc,
        availabilities: available,
        success: req.flash("success"),
        error: req.flash("error"),
      });

    } catch (error) {
      console.error("Error loading availability list:", error.message);
      req.flash("error", "Something went wrong while loading availabilities.");
      res.redirect("/doctor/dashboard");
    }
  }


  async updateAvailability(req, res) {
    try {
      const { day, location, tags, times } = req.body;
      console.log("Incoming Update Data:", req.body);

      const id = req.params.id;

      const availability = await avaibility.findById(id);
      if (!availability) {
        req.flash("error", "No such availability found.");
        return res.redirect("/doctor/availability-list");
      }

      const doctorData = await doctor.findOne({ email: req.user.email });
      if (!doctorData) {
        req.flash("error", "Doctor not found.");
        return res.redirect("/doctor/availability-list");
      }

      // Build sessions[] from tags and times
      let sessions = [];
      if (Array.isArray(tags) && Array.isArray(times)) {
        for (let i = 0; i < tags.length; i++) {
          const timeArray = times[i]
            .split(',')
            .map(t => t.trim())
            .filter(Boolean);
          sessions.push({ tag: tags[i], times: timeArray });
        }
      } else {
        // Single input fallback
        const timeArray = typeof times === 'string' ? times.split(',').map(t => t.trim()) : [];
        sessions = [{ tag: tags, times: timeArray }];
      }

      // Optional: validate if you want
      const { error, value } = avaibilityvalidation.validate({
        day,
        location,
        sessions,
      });

      if (error) {
        req.flash("error", error.details[0].message);
        return res.redirect("/doctor/availability-list");
      }

      // Update availability
      await avaibility.findOneAndUpdate(
        { _id: id },
        {
          day: value.day,
          sessions: value.sessions,
          location: value.location,
        },
        { new: true }
      );

      req.flash("success", "Availability updated successfully.");
      res.redirect("/doctor/availability-list");
    } catch (error) {
      console.error("Error in updateAvailability:", error);
      req.flash("error", "Something went wrong.");
      res.redirect("/doctor/availability-list");
    }
  }




  async delete_availability(req, res) {
    try {
      const id = req.params.id;

      const exists = await avaibility.findById(id);
      if (!exists) {
        req.flash('error', "Availability ID doesn't exist.");
        return res.redirect('/doctor/availability-list');
      }

      await avaibility.findByIdAndDelete(id);
      req.flash('success', 'Availability deleted successfully.');
      res.redirect('/doctor/availability-list');
    } catch (error) {
      console.error(error);
      req.flash('error', 'Error occurred while deleting availability.');
      res.redirect('/doctor/availability-list');
    }
  }


  // DoctorEjsController.js
  async setAvailabilityStatus(req, res) {
    try {
      const { id } = req.params;
      const { do_it } = req.body;

      const avail = await avaibility.findById(id);
      if (!avail) {
        req.flash('error', 'Availability not found.');
        return res.redirect('/doctor/availability-list');
      }

      if (do_it === 'yes') {
        avail.isavailable = true;
      } else if (do_it === 'no') {
        avail.isavailable = false;
      } else {
        req.flash('error', 'Invalid action provided.');
        return res.redirect('/doctor/availability-list');
      }

      await avail.save();
      req.flash('success', `Availability marked as ${avail.isavailable ? 'Available' : 'Not Available'}.`);
      res.redirect('/doctor/availability-list');
    } catch (error) {
      console.error(error);
      req.flash('error', 'An error occurred while updating status.');
      res.redirect('/doctor/availability-list');
    }
  }




  async renderTodaysAppointments(req, res) {
    try {
      const availabilities = await avaibility.find({ doctorId: new mongoose.Types.ObjectId(req.user.id) });

      if (!availabilities.length) {
        req.flash('error', 'No availability found.');
        return res.render('doctor/doctor-itself/today-appointments', {
          appointments: [],
          success: req.flash('success'),
          error: req.flash('error'),
          user: req.user
        });
      }

      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);

      const aggregated = await Promise.all(
        availabilities.map(avail =>
          appointment.aggregate([
            {
              $match: {
                doctor_availableId: avail._id,
                date: { $gte: startOfDay, $lte: endOfDay }
              }
            },
            {
              $lookup: {
                from: 'useradmins',
                localField: 'patientId',
                foreignField: '_id',
                as: 'patient'
              }
            },
            { $unwind: '$patient' },
            {
              $project: {
                date: 1,
                timeSlot: 1,
                reason: 1,
                notes: 1,
                status: 1,
                createdAt: 1,
                patient: {
                  name: '$patient.name',
                  email: '$patient.email',
                  phone: '$patient.phone',
                  gender: '$patient.gender',
                  age: '$patient.age'
                }
              }
            }
          ])
        )
      );

      const appointments = aggregated.flat();
      res.render('doctor/doctor-itself/today-appointments', {
        appointments,
        success: req.flash('success'),
        error: req.flash('error'),
        user: req.user
      });

    } catch (err) {
      console.error(err);
      req.flash('error', 'Failed to load today\'s appointments.');
      res.render('doctor/doctor-itself/today-appointments', {
        appointments: [],
        success: req.flash('success'),
        error: req.flash('error'),
        user: req.user
      });
    }
  }

  // DoctorEjsController.js
  async particular_patient_appointment_modal(req, res) {
    try {
      const id = req.params.id;

      const exist = await appointment.findById(id);
      if (!exist) {
        req.flash("error", "No such appointment found");
        return res.redirect("/doctor/appointments/today");
      }

      const details = await appointment.aggregate([
        { $match: { _id: new mongoose.Types.ObjectId(id) } },
        {
          $lookup: {
            from: "useradmins",
            localField: "patientId",
            foreignField: "_id",
            as: "patient"
          }
        },
        { $unwind: "$patient" },
        {
          $project: {
            _id: 1,
            "patient.name": 1,
            "patient.email": 1,
            "patient.phone": 1,
            reason: 1,
            date: 1,
            status: 1
          }
        }
      ]);

      res.render("doctor/modals/patient-details-modal", {
        details: details[0]
      });
    } catch (err) {
      console.error(err);
      req.flash("error", "Could not load patient details.");
      return res.redirect("/doctor/appointments/today");
    }
  }

  async renderAllAppointments(req, res) {
    try {
      const availList = await avaibility.find({ doctorId: req.user.id });
      if (!availList.length) {
        req.flash('error', 'No availability found.');
        return res.render('doctor/doctor-itself/all-appointments', {
          appointments: [],
          success: req.flash('success'),
          error: req.flash('error'),
          user: req.user
        });
      }

      const nested = await Promise.all(
        availList.map(avail =>
          appointment.aggregate([
            { $match: { doctor_availableId: new mongoose.Types.ObjectId(avail._id) } },
            {
              $lookup: {
                from: 'useradmins',
                localField: 'patientId',
                foreignField: '_id',
                as: 'patient'
              }
            },
            { $unwind: '$patient' },
            {
              $project: {
                date: 1,
                time: 1,
                timeSlot: 1,           
                status: 1,
                reason: 1,            
                symptoms: 1,
                notes: 1,
                createdAt: 1,
                patient: {
                  name: '$patient.name',
                  email: '$patient.email',
                  phone: '$patient.phone',
                  gender: '$patient.gender',
                  age: '$patient.age'
                }
              }
            }
          ])
        )
      );

      const appointments = nested.flat();
      res.render('doctor/doctor-itself/all-appointments', {
        appointments,
        success: req.flash('success'),
        error: req.flash('error'),
        user: req.user
      });
    } catch (err) {
      console.error(err);
      req.flash('error', 'Failed to load appointments.');
      res.render('doctor/doctor-itself/all-appointments', {
        appointments: [],
        success: req.flash('success'),
        error: req.flash('error'),
        user: req.user
      });
    }
  }



  // Mark all past confirmed appointments as cancelled
  async markAbsentAppointments(req, res) {
    try {
      const avail = await avaibility.findOne({ doctorId: req.user.id });
      if (!avail) {
        req.flash('error', 'No availability created yet.');
        return res.redirect('/doctor/appointments/all');
      }

      const allAppointments = await appointment.find({ doctor_availableId: avail._id });
      let count = 0;

      for (let app of allAppointments) {
        if (new Date(app.date) < new Date() && app.status === 'confirmed') {
          app.status = 'cancelled';
          await app.save();
          count++;
        }
      }

      req.flash('success', `${count} past confirmed appointment(s) marked cancelled.`);
      res.redirect('/doctor/appointments/all');
    } catch (err) {
      console.error(err);
      req.flash('error', 'Error marking absent appointments.');
      res.redirect('/doctor/appointments/all');
    }
  }

  // Confirm a single appointment
  async confirmAppointmentEJS(req, res) {
    try {
      const { id } = req.params;
      const avail = await avaibility.findOne({ doctorId: req.user.id });
      if (!avail) {
        req.flash('error', 'No availability created yet.');
        return res.redirect('/doctor/appointments/all');
      }

      const appoint = await appointment.findById(id);
      if (!appoint || appoint.doctor_availableId.toString() !== avail._id.toString()) {
        req.flash('error', 'Invalid appointment.');
        return res.redirect('/doctor/appointments/all');
      }

      appoint.status = 'confirmed';
      await appoint.save();
      req.flash('success', 'Appointment confirmed.');
      res.redirect('/doctor/appointments/all');
    } catch (err) {
      console.error(err);
      req.flash('error', 'Error confirming appointment.');
      res.redirect('/doctor/appointments/all');
    }
  }

  // Mark a single appointment completed
  async completeAppointmentEJS(req, res) {
    try {
      const { id } = req.params;
      const app = await appointment.findById(id);
      if (!app) {
        req.flash('error', 'Appointment not found.');
        return res.redirect('/doctor/appointments/all');
      }
      if (app.status !== 'confirmed') {
        req.flash('error', `Cannot complete a "${app.status}" appointment.`);
        return res.redirect('/doctor/appointments/all');
      }

      app.status = 'completed';
      await app.save();
      req.flash('success', 'Appointment marked completed.');
      res.redirect('/doctor/appointments/all');
    } catch (err) {
      console.error(err);
      req.flash('error', 'Error completing appointment.');
      res.redirect('/doctor/appointments/all');
    }
  }





}
module.exports = new DoctorEjsController();