import 'dotenv/config';
//importo cors para loggear las request HTTP
import cors from 'cors';
//importo express para levantar el server HTTP
import express from 'express';
//importo la funcion readdirSync fs para cargar las routes
import { readdirSync } from 'fs';
//importo mongoose para conectar mi app a mongodb
import mongoose from 'mongoose';
//importo morgan
import morgan from 'morgan';
//importo cookie-parser para leer cookies
import cookieParser from 'cookie-parser';
//importo http para crear el server
import { createServer } from 'http';
//importo socket.io
import { Server } from 'socket.io';
//importo jwt para verificar tokens en socket.io
import jwt from 'jsonwebtoken';
//importo la funcion para inicializar socket.io en notifications
import { initializeSocketIO } from './utils/notifications.js';
//importo node-cron para scheduled jobs
import cron from 'node-cron';
//importo el job de deadline reminders
import { checkDeadlines } from './jobs/deadlineReminder.js';

//creo una app express (un server)
const app = express();

//creo el server HTTP
const httpServer = createServer(app);

//conecto db
mongoose
	.connect(process.env.DATABASE, {
		useNewUrlParser: true,
		useUnifiedTopology: true,
	})
	.then(() => console.log('***DB CONNECTED***'))
	.catch((error) => console.log(`***DB CONNECTION ERROR => ${error}***`));

//aplico middlewares utilizando app.use
app.use(cors());
//express.json() /étodo incorporado en express para reconocer el objeto de solicitud entrante como un objeto JSON. Este metodo se llama, middleware
app.use(express.json());
//método incorporado en express para reconocer el objeto de solicitud entrante como cadenas o matrices
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));
//cookie parser para leer cookies
app.use(cookieParser());

//serve static files from uploads directory
app.use('/uploads', express.static('uploads'));

//configure Socket.IO
const io = new Server(httpServer, {
	cors: {
		origin: process.env.CLIENT_URL || 'http://localhost:3000',
		credentials: true,
	},
});

//Socket.IO authentication middleware
io.use((socket, next) => {
	try {
		// Get token from handshake auth or query
		const token = socket.handshake.auth.token || socket.handshake.query.token;

		if (!token) {
			return next(new Error('Authentication error: No token provided'));
		}

		// Verify JWT token
		const decoded = jwt.verify(token, process.env.JWT_SECRET);
		socket.userId = decoded._id;
		next();
	} catch (error) {
		next(new Error('Authentication error: Invalid token'));
	}
});

//Socket.IO connection handler
io.on('connection', (socket) => {
	console.log(`User connected: ${socket.userId}`);

	// Join user to their personal room
	socket.join(String(socket.userId));

	socket.on('disconnect', () => {
		console.log(`User disconnected: ${socket.userId}`);
	});
});

//Initialize Socket.IO in notifications utility
initializeSocketIO(io);

//Schedule deadline reminder job - runs every hour
cron.schedule('0 * * * *', () => {
	console.log('[Cron] Running deadline reminder job');
	checkDeadlines();
});

console.log('[Cron] Deadline reminder job scheduled (runs every hour)');

//mapeo todas mis rutas, leo el archivo routes y por cada ruta que exporto hago un app.use

readdirSync('./routes').map(async (route) => {
	const routeModule = await import(`./routes/${route}`);
	app.use('/api/v1', routeModule.default);
});
//port

const PORT = process.env.PORT || 8000;

httpServer.listen(PORT, () => {
	console.log(`***SERVER IS RUNNING ON PORT ${PORT}***`);
});
