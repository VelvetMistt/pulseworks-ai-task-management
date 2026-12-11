import express from "express";
import taskRouter from './routes/tasks.js'
import userRouter from "./routes/users.js";
import authRouter from "./routes/auth.js"
import workSpaceRouter from "./routes/workspace.js";
import cors from "cors" 
import mongoose from "mongoose"
import requireAuth from "./middlewares/auth.js";
import aiRouter from "./routes/ai.js"
import aiRateLimiter from "./middlewares/rateLimit.js";
import http from "http"
import {Server} from "socket.io"
import socketHandler from "./sockets/socket.js";
import createWorkspaceHandler from "./sockets/workspaceHandler.js";
import socketAuth from "./sockets/socketAuth.js"
import logger from "./config/logger.js";
import morgan from "morgan";

const app=express();
const server = http.createServer(app)
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "0.0.0.0";
const corsOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
const corsOptions = {
    origin(origin, callback) {
        callback(null, !origin || corsOrigins.includes(origin));
    },
};

const io = new Server(server, {
    cors: { origin: corsOrigins }
})
const workspaceHandler = createWorkspaceHandler(io)
app.set("io", io)
app.set("workspaceHandler", workspaceHandler)
io.use(socketAuth);
socketHandler(io, workspaceHandler);

app.use(
    morgan("combined",{
        stream:{
            write:(message)=>{
                logger.http(message.trim())
            }
        }
    })
)
//Middleware
app.use(cors(corsOptions))
app.use(express.json())

app.use((req,res,next)=>{
    logger.info("Recieved Request", { method: req.method, path: req.path });
    next();// if we dont add next() then the request is always in pending status,it must be present inside a middleware
})


app.get("/api/health",(req,res)=>{
    res.json({
        application:"PulseWorks AI",
        status:"running"
    });
});


app.use('/api/tasks', requireAuth, taskRouter);
app.use("/api/users", requireAuth, userRouter);
app.use("/api/auth", authRouter);
app.use("/api/ai", requireAuth, aiRateLimiter ,aiRouter);
app.use("/api/workspaces",requireAuth, workSpaceRouter)

app.get("/",(req,res)=>{
    res.json({
        Name:"Arun",
    });
});

// app.listen(3000, () =>{
//     console.log("API running at http://localhost:3000");
// })


const mongoUrl = process.env.MONGO_URI || process.env.MONGO_URL;

if (!mongoUrl) {
    logger.error("Missing MongoDB connection string. Set MONGO_URI or MONGO_URL.");
    process.exit(1);
}

// Keep older local .env files working when an Atlas password contains a raw '@'.
// New values should still be URL-encoded before being put in the connection URI.
const normalizeMongoUrl = (url) => {
    const schemeEnd = url.indexOf("://");
    if (schemeEnd < 0) return url;

    const rest = url.slice(schemeEnd + 3);
    const pathStart = rest.search(/[/?#]/);
    const authority = pathStart < 0 ? rest : rest.slice(0, pathStart);
    const lastAt = authority.lastIndexOf("@");
    const userInfo = authority.slice(0, lastAt);
    const separator = userInfo.indexOf(":");

    if (lastAt > 0 && separator > 0 && userInfo.includes("@")) {
        const user = userInfo.slice(0, separator);
        const password = userInfo.slice(separator + 1).replaceAll("@", "%40");
        const host = authority.slice(lastAt + 1);
        const normalizedAuthority = `${user}:${password}@${host}`;
        return url.replace(authority, normalizedAuthority);
    }

    return url;
};

mongoose.connect(normalizeMongoUrl(mongoUrl)).then(()=>{
    logger.info("MongoDB connected");
    server.listen(port, host, ()=>{
        logger.info(`API running at http://${host}:${port}`);
    });
}).catch((error)=>{
    logger.error("Could not start the application", { error: error.message });
    process.exit(1)
})
