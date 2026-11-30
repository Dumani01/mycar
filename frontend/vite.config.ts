import {defineConfig} from 'vite';
export default defineConfig({server:{proxy:{'/api':'http://127.0.0.1:3009'}},preview:{proxy:{'/api':'http://127.0.0.1:3009'}}});
