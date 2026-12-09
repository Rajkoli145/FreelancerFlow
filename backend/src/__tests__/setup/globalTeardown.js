const fs = require('fs');

module.exports = async () => {
  const mongoServer = global.__MONGOD__;

  if (mongoServer) {
    await mongoServer.stop();
  }

  const uriFile = global.__MONGOD_URI_FILE__;
  if (uriFile && fs.existsSync(uriFile)) {
    fs.unlinkSync(uriFile);
  }
};
