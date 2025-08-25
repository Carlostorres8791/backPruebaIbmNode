import express, { NextFunction, Request, Response } from "express";
import usersData from "./users.json";
import fs from "fs";
import path from "path";
import morgan from "morgan";
import winston from "winston";
import cors from 'cors';


const app = express();

//=====================================================
// Configuración de Winston (Generación de logs)
//=====================================================

const logger = winston.createLogger({
  level: "info",
  format: winston.format.combine(
    winston.format.timestamp({format: "YYYY-MM-DD HH:mm:ss"}),
    winston.format.printf(({ level, message, timestamp })=>{
      return`[${timestamp}] ${level.toLocaleUpperCase()}: ${message}`;
    })
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: path.join(__dirname, "logs", "error.log"), level: "error" }),
    new winston.transports.File({ filename: path.join(__dirname, "logs", "combined.log") })
  ],
});

//========================================================
//Middleware
//Habilitar CORS para el front de angular 
//========================================================
app.use(cors({ origin: "http://localhost:4200" }));
app.use(express.json());

//Morgan para logs en el request HTTP
app.use(morgan("dev")); //consola
app.use(morgan("combined", { stream: fs.createWriteStream(path.join(__dirname, "logs", "access.log"), { flags: "a"}) }));


//===========================================================
//Función para convertir la imagen a base64
//===========================================================
function getBase64Image(fileName: string): string {
  try {
    const filePath = path.join(__dirname, "img", fileName);
    if (!fs.existsSync(filePath)) {
      logger.warn(`Imagen no encontrada: ${filePath}`);
      return "";      
    }
    const imageBuffer = fs.readFileSync(filePath);
    return imageBuffer.toString("base64");
  } catch (error) {
    logger.error(`Error al convertir la imagen a base64: ${error}`);
    return "";
  }
}

//============================================================
// Endpoint de login
//============================================================
app.post("/login", (req: Request, res: Response) => {
  const { user, password } = req.body;

  const userFound = usersData.users.find(
    (u) => u.user === user && u.password === password
  );

  if (userFound) {

    //Convierte la foto a base64 desde el directorio "img"
    const profilePhotoBase64 = getBase64Image(userFound.profilePhoto);

    logger.info(`Login existoso: ${user}`);
    
    return res.json({
      resultCode: 0,  
      firstName: userFound.firstName,
      lastName: userFound.lastName,
      age: userFound.age,
      profilePhoto: profilePhotoBase64,
      video: userFound.video
    });
  } else {
    logger.warn(`Login fallido: ${user}`);
    return res.status(401).json({
      resultCode: 1,  
      firstName: "",
      lastName: "",
      age: 0,
      profilePhoto: "",
      video: ""
    });
  }
});

//=========================================================
//Middleware para manejo de errores
//=========================================================

app.use((err: Error, req: Request, res: Response, next: NextFunction)=>{
  logger.error(`Error inesperado: ${err.message}`);
  res.status(500).json({ error: "Internal Server Error"});
});

//=====================================================
// Captura de cierre del servidor
//=====================================================
process.on("SIGINT", () => {
  logger.info("Servidor detenido");
  console.log("Servidor detenido");
  process.exit(0);
});

process.on("SIGTERM", () => {
  logger.info("Servidor detenido (SIGTERM)");
  process.exit(0);
});

//=========================================================
// Iniciar servidor
//=========================================================
app.listen(3000, () => {
  console.log("Servidor Node corriendo en http://localhost:3000");
  logger.info("Servidor inicado en el puerto 3000")
});
