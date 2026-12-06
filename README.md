# JGH Student Management API — Elective 3 (Module 8)

A structured backend and web application developed using **Node.js**, **Express.js**, **MongoDB**, and **Mongoose**. The project follows a modular architecture (separation of concerns across config, controllers, middleware, models, and routes) and provides full CRUD operations for managing student records through both a RESTful API and an HTML/CSS/JavaScript interface.

## Features

- **Student & Teacher Authentication** (Sign in & Create account with `student` / `teacher` role selection, `HttpOnly` session cookies, and Bearer token support)
- **Teacher Role:** Switch between **Student List** (full CRUD on all students + enrollment status, teacher remarks, live insights, sorting & CSV export) and **Teacher List** (full CRUD on teachers + CSV export)
- **Student Role:** Clean student-only view with full CRUD over **their own** student record(s) only (no access to Teacher List or other students)
- Live search, course/year/status/department filters, and optional pagination (`page`, `limit`)
- Request validation, role authorization middleware, and centralized error handling
- Modern responsive web interface in `public/`

## Technologies Used

- **Node.js** (v20.19+)
- **Express.js** (v5)
- **MongoDB**
- **Mongoose**
- **dotenv**
- **Postman** (for API testing)

## Project Structure

```text
JGHexpress-mdb/
├── config/
│   └── database.js           # MongoDB connection setup
├── controllers/
│   └── studentController.js  # CRUD business logic for students
├── middleware/
│   ├── errorHandler.js       # Centralized error-handling middleware
│   └── validateStudent.js    # Request body validation middleware
├── models/
│   └── Student.js            # Mongoose Student schema and model
├── routes/
│   └── studentRoutes.js      # Express Router defining student endpoints
├── public/                   # Frontend HTML, CSS, and client-side JS
├── test/
│   └── students.test.js      # Automated HTTP + MongoDB integration tests
├── .env                      # Environment variables (ignored by Git)
├── .env.example              # Environment configuration template
├── .gitignore                # Ignored files (node_modules, .env, logs)
├── app.js                    # Main Express application entry point
├── package.json              # Project metadata, scripts, and dependencies
└── README.md                 # Project documentation
```

## Installation & Configuration

1. Install **Node.js 20.19+** and **MongoDB Community Server**, and ensure the MongoDB service is running.
2. Open a terminal in the project folder and install dependencies:

   ```bash
   npm install
   ```

3. Configure environment variables in `.env` (you can copy `.env.example`):

   ```env
   PORT=3000
   MONGO_URI=mongodb://127.0.0.1:27017/JGH
   ```

## Running the Application

Start the server:

```bash
npm start
```

For automatic restarts during development:

```bash
npm run dev
```

When running successfully, the terminal displays:

```text
MongoDB Connected Successfully
Server running on port 3000. Open http://localhost:3000
```

- Web Interface: `http://localhost:3000`
- API Health Check: `http://localhost:3000/api`

## API Documentation

### Authentication Endpoints (`/api/auth`)

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Register a new `student` or `teacher` account |
| `POST` | `/api/auth/login` | Sign in and receive a session cookie + Bearer token |
| `POST` | `/api/auth/logout` | Clear session cookie |
| `GET` | `/api/auth/me` | Get the currently signed-in user |

### Student Endpoints (`/api/students` & `/students`)
*Teachers have full CRUD over all students (including `status` and `remarks`); Students can CRUD only their own records.*

| Method | Endpoint | Description | Success Status |
| --- | --- | --- | --- |
| `GET` | `/api/students` | Retrieve students (all for Teacher; own records for Student) | `200 OK` |
| `GET` | `/api/students/:id` | Retrieve one student by MongoDB `_id` | `200 OK` |
| `POST` | `/api/students` | Create a new student record | `201 Created` |
| `PUT` | `/api/students/:id` | Update a student record by `_id` | `200 OK` |
| `DELETE` | `/api/students/:id` | Delete a student record by `_id` | `204 No Content` |

### Teacher Endpoints (`/api/teachers` & `/teachers`)
*Strictly restricted to Teacher accounts (`403 Forbidden` for Students).*

| Method | Endpoint | Description | Success Status |
| --- | --- | --- | --- |
| `GET` | `/api/teachers` | Retrieve all teachers (supports `?search=`, `?department=`) | `200 OK` |
| `GET` | `/api/teachers/:id` | Retrieve one teacher by MongoDB `_id` | `200 OK` |
| `POST` | `/api/teachers` | Create a new teacher record | `201 Created` |
| `PUT` | `/api/teachers/:id` | Update a teacher record by `_id` | `200 OK` |
| `DELETE` | `/api/teachers/:id` | Delete a teacher record by `_id` | `204 No Content` |

### Error Status Codes

- `400 Bad Request` — Invalid student ID (`CastError`), missing/invalid fields (`ValidationError`), or malformed JSON
- `404 Not Found` — Student record or API endpoint does not exist
- `409 Conflict` — Duplicate key error
- `500 Internal Server Error` — Unexpected server error

### Example JSON Request Body (`POST` / `PUT`)

```json
{
  "name": "Juan Dela Cruz",
  "course": "BS Information Technology",
  "yearLevel": 3,
  "email": "juan@example.com",
  "contact": "09171234567"
}
```

## Database Documentation

- **Database:** `JGH` (configurable via `MONGO_URI` in `.env`)
- **Collection:** `students`

| Field | Data Type | Validation / Notes |
| --- | --- | --- |
| `_id` | `ObjectId` | Automatically generated unique identifier |
| `name` | `String` | Required, trimmed, max 120 characters |
| `course` | `String` | Required, trimmed, max 120 characters |
| `yearLevel` | `Number` | Required, whole number from `1` to `6` |
| `email` | `String` | Required, trimmed, lowercase, valid email format |
| `contact` | `String` | Optional, trimmed, max 30 characters |
| `createdAt` | `Date` | Automatically added by Mongoose `timestamps` |
| `updatedAt` | `Date` | Automatically updated by Mongoose `timestamps` |

## Testing Documentation

Run the automated integration test suite (requires MongoDB running locally):

```bash
npm test
```

| Test ID | Feature | Expected Result |
| --- | --- | --- |
| `TC-01` | Create Student | Returns `201` and saves the student document in MongoDB. |
| `TC-02` | View Students | Returns `200` and lists all registered students. |
| `TC-03` | View Student by ID | Returns `200` with the matching student's information. |
| `TC-04` | Update Student | Returns `200` with the updated student details. |
| `TC-05` | Delete Student | Returns `204` and removes the student record from MongoDB. |
| `TC-06` | Invalid Student ID | Returns `400` (`Invalid resource ID.`). |
| `TC-07` | Missing / Invalid Field | Returns `400` with a validation error message. |
