const fs = require("fs");
const path = require("path");
exports.removefile = (filepath)=>{
    const fullpath = path.join(__dirname,'..','..',filepath)
     fs.unlink(filepath,(error,_)=>{
         if(error){
            console.log("Error occured: ",error);
            
         }
         else
          console.log("File removed..");
          
     })
}

