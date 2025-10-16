import pkg from "pg";
const { Pool } = pkg;

const pool = new Pool({
  user: "postgres",       // ganti sesuai username PostgreSQL kamu
  host: "localhost",      // biasanya localhost
  database: "portfolio_db",   // ganti sesuai nama database kamu
  password: "Gojal3009", // password PostgreSQL kamu
  port: 5432,             // default PostgreSQL port
});

export default pool;