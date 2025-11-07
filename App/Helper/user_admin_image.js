const multer = require("multer");
const path = require("path")
const storage= multer.diskStorage({
    destination:(req,file,cb)=>{
     cb(null,'./uploads/userimage',path.join(__dirname,'uploads'));
    },
    filename:(req,file,cb)=>{
      cb(null,"User"+Date.now()+"__"+file.originalname)
    }
});

const file = (req,file,cb)=>{
  const extension = path.extname(file.originalname);
  if(extension === '.jpg' || extension === '.png' || extension=== '.jpeg'){
    cb(null,true);
  }
  else{
    cb(new Error("Sorry! Only jpeg,png or jpg are allowed..."),false)
  }
}

const upload = multer({
    storage,
    file
});
module.exports = upload;