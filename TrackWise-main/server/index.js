const express = require("express")
const app = express()
const cors = require("cors")
const connectToDB = require("./config/db")
const dotenv = require("dotenv").config()

const PORT = 7000

app.use(cors({
    origin: "*"
}))

app.use(express.json())

connectToDB()

const tokenRoutes = require("./routes/tokenRoutes")
const adminRoutes = require("./routes/adminRoutes")
const trainerRoutes = require("./routes/trainerRoutes")
const studentRoutes = require("./routes/studentRoutes")
const aiRoutes = require("./routes/aiRoutes")
const chatRoutes = require("./routes/chatRoutes")

app.use("/api/admin", adminRoutes)
app.use("/api/token", tokenRoutes)
app.use("/api/trainer", trainerRoutes)
app.use("/api/student", studentRoutes)
app.use("/api/ai", aiRoutes)
app.use("/api/chat", chatRoutes)


app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`)
})