const session = require("express-session");
const flash = require("connect-flash");

const setupflash = (app) =>{
    app.use(session({
        secret:process.env.SESSION_SECRET,
        resave:false,
        saveUninitialized:true
    }))

app.use(flash());

app.use((req,res,next)=>{
    res.locals.success = req.flash('success');
    res.locals.error = req.flash('error');
    next();
});
}
module.exports = setupflash;
