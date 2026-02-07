import express from "express";
import dotenv from "dotenv";
import routes from "./routes";
import morgan from "morgan";
import { setupSwagger } from "./swagger";
import cors from "cors";
import globalErrorHandler from "./utils/globalErrorHandler";
import AppError from "./utils/appError";
import { ensureDefaultAdmin } from "./utils/ensureDefaultAdmin";

dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(express.json());
app.use(cors());
app.options("*", cors());
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));
setupSwagger(app);
app.get("/", (req, res) => {
  res.send("Hello World");
});
app.use("/api", routes);

app.all("*", (req, _res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server`, 404));
});

app.use(globalErrorHandler);

ensureDefaultAdmin()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`Default admin login: ashrafqurratulain@gmail.com / Admin@123`);
    });
  })
  .catch((err) => {
    console.error("Failed to ensure default admin:", err);
    process.exit(1);
  });
