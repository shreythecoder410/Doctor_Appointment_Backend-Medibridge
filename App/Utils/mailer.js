const nodemail = require("nodemailer");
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

// Reusable SendMail Function (for appointments etc.)
exports.sendMail = async ({ to, subject, html }) => {
  try {
    const info = await transporter.sendMail({
      from: `"Medibridge Appointment" <${process.env.EMAIL}>`,
      to,
      subject,
      html,
    });
    console.log("Mail sent:", info.response);
  } catch (err) {
    console.error(" Failed to send mail:", err);
  }
};



// mailer.js
// exports.sendMail = async ({ to, subject, type, data }) => {
//   try {
//     let html = "";

//     if (type === "appointment-confirmation") {
//       html = `
//         <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: auto; border-radius: 10px; overflow: hidden; box-shadow: 0 0 15px rgba(0,0,0,0.1);">
//           <div style="background: #e3f2fd; padding: 20px 30px;">
//             <h2 style="color: #1976d2; text-align: center;">Appointment Confirmed</h2>
//             <p style="font-size: 16px; color: #333;">Dear ${data.patientName},</p>
//             <p style="font-size: 15px; color: #444;">
//               Your appointment with <strong>Dr. ${data.doctorName}</strong> has been booked successfully.
//             </p>

//             <div style="margin: 20px 0;">
//               <p><strong>Date:</strong> ${data.date}</p>
//               <p><strong>Time:</strong> ${data.time}</p>
//               <p><strong>Location:</strong> ${data.location}</p>
//               <p><strong>Specialization:</strong> ${data.specialization}</p>
//               <p><strong>Reason:</strong> ${data.reason}</p>
//             </div>

//             <p style="font-size: 14px; color: #555;">We will see you soon!</p>
//           </div>

//           <div style="background: #f1f8ff; padding: 15px 30px; text-align: center;">
//             <p style="margin: 0; font-size: 14px; color: #1976d2;">Contact Us:</p>
//             <p style="margin: 5px 0; font-size: 14px; color: #444;">
//               📞 +91 1800 256 256 | ✉️ Medibridge2025@yopmail.com<br/>
//               📍 Kolkata, India
//             </p>
//             <div style="margin-top: 10px;">
//               <a href="#"><img src="https://img.icons8.com/color/24/facebook-new.png"/></a>
//               <a href="#"><img src="https://img.icons8.com/color/24/twitter--v1.png"/></a>
//               <a href="#"><img src="https://img.icons8.com/color/24/linkedin.png"/></a>
//               <a href="#"><img src="https://img.icons8.com/color/24/instagram-new--v1.png"/></a>
//             </div>
//           </div>
//         </div>
//       `;
//     }

//     const info = await transporter.sendMail({
//       from: `"Medibridge Appointment" <${process.env.EMAIL}>`,
//       to,
//       subject,
//       html,
//     });

//     console.log("Mail sent:", info.response);
//   } catch (err) {
//     console.error("Failed to send mail:", err);
//   }
// };


exports.registermail = (email, otp) => {
  transporter.sendMail({
    to: email,
    subject: "Medibridge Appointment - Registration OTP Verification",
    html: `
      <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: auto; border-radius: 10px; overflow: hidden; box-shadow: 0 0 15px rgba(0,0,0,0.1);">
        <div style="background: #e3f2fd; padding: 20px 30px;">
          <h2 style="color: #1976d2; text-align: center;">Medibridge Appointment</h2>
          <p style="font-size: 16px; color: #333;">Dear user,</p>
          <p style="font-size: 15px; color: #444;">Thank you for registering with <strong>Medibridge Appointment</strong>. Use the OTP below to verify your email:</p>

          <div style="text-align: center; margin: 30px 0;">
            <span style="font-size: 28px; font-weight: bold; color: #0d47a1; background: #bbdefb; padding: 12px 24px; border-radius: 8px; display: inline-block;">${otp}</span>
          </div>

          <p style="font-size: 14px; color: #555;">If you did not initiate this request, please ignore this email.</p>

           <p style="margin-top: 30px; font-size: 14px; color: #999;">Medibridge Appointment System</p>
        </div>

        <div style="background: #f1f8ff; padding: 15px 30px; text-align: center;">
          <p style="margin: 0; font-size: 14px; color: #1976d2;">Contact Us:</p>
          <p style="margin: 5px 0; font-size: 14px; color: #444;">
            📞 +91 1800 256 256 | ✉️ medibridge2025@yopmail.com<br/>
            📍 Kolkata, India
          </p>
          <div style="margin-top: 10px;">
            <a href="#" style="margin: 0 8px;"><img src="https://img.icons8.com/color/24/facebook-new.png"/></a>
            <a href="#" style="margin: 0 8px;"><img src="https://img.icons8.com/color/24/twitter--v1.png"/></a>
            <a href="#" style="margin: 0 8px;"><img src="https://img.icons8.com/color/24/linkedin.png"/></a>
            <a href="#" style="margin: 0 8px;"><img src="https://img.icons8.com/color/24/instagram-new--v1.png"/></a>
          </div>
        </div>
      </div>
    `
  }, (error, info) => {
    if (error) {
      console.error("Registration mail failed:", error);
    } else {
      console.log("Registration mail sent:", info.response);
    }
  });
};



exports.forgotmail = (email, otp) => {
  transporter.sendMail({
    to: email,
    subject: "Medibridge Appointment - Password Reset OTP",
    html: `
      <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: auto; border-radius: 10px; overflow: hidden; box-shadow: 0 0 15px rgba(0,0,0,0.1);">
        <div style="background: #e1f5fe; padding: 20px 30px;">
          <h2 style="color: #0288d1; text-align: center;">Password Reset Request</h2>
          <p style="font-size: 16px; color: #333;">Dear user,</p>
          <p style="font-size: 15px; color: #444;">We received a request to reset your password for your <strong>Medibridge Appointment</strong> account. Use the OTP below to continue:</p>

          <div style="text-align: center; margin: 30px 0;">
            <span style="font-size: 28px; font-weight: bold; color: #01579b; background: #b3e5fc; padding: 12px 24px; border-radius: 8px; display: inline-block;">${otp}</span>
          </div>

          <p style="font-size: 14px; color: #555;">If you didn’t request this, you can safely ignore the email.</p>

           <p style="margin-top: 30px; font-size: 14px; color: #999;">Medibridge Appointment System</p>
        </div>

        <div style="background: #f1f8ff; padding: 15px 30px; text-align: center;">
          <p style="margin: 0; font-size: 14px; color: #1976d2;">Contact Us:</p>
          <p style="margin: 5px 0; font-size: 14px; color: #444;">
            📞 +91 1800 256 256 | ✉️ medibridge2025@yopmail.com<br/>
            📍 Kolkata, India
          </p>
          <div style="margin-top: 10px;">
            <a href="#" style="margin: 0 8px;"><img src="https://img.icons8.com/color/24/facebook-new.png"/></a>
            <a href="#" style="margin: 0 8px;"><img src="https://img.icons8.com/color/24/twitter--v1.png"/></a>
            <a href="#" style="margin: 0 8px;"><img src="https://img.icons8.com/color/24/linkedin.png"/></a>
            <a href="#" style="margin: 0 8px;"><img src="https://img.icons8.com/color/24/instagram-new--v1.png"/></a>
          </div>
        </div>
      </div>
    `
  }, (error, info) => {
    if (error) {
      console.error("Forgot password mail failed:", error);
    } else {
      console.log("Forgot password mail sent:", info.response);
    }
  });
};

