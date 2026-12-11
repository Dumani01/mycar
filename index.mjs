// Vercel detects this root Express entry and runs the API as a Function.
// Frontend assets are built separately into /public for Vercel's static CDN.
import {createApp} from './backend/server.mjs';

export default createApp();
