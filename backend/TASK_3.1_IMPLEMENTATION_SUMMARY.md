# Task 3.1 Implementation Summary: Assignment Model and Teacher Assignment CRUD API

## Task Description
Implement Assignment model and Teacher Assignment CRUD API with the following requirements:
- Create `backend/models/assignment.js` with classSubject, title, description, deadline, attachmentPath, createdBy fields
- Create `backend/controllers/assignments.js` with `createAssignment`, `getAssignments`, `getAssignmentById`, `updateAssignment`, `deleteAssignment`
- Create `backend/routes/assignments.js` under `/api/v1/assignments`
- `getAssignments` must sort by `deadline` ascending
- Validates Requirements: 6.1, 6.2, 6.3

## Implementation Status
✅ **COMPLETED** - All components implemented and tested successfully.

## Components Implemented

### 1. Assignment Model (`backend/models/assignment.js`)
- **Fields:**
  - `classSubject`: ObjectId reference to ClassSubject (required)
  - `title`: String (required, trimmed)
  - `description`: String (optional, trimmed)
  - `deadline`: Date (required)
  - `attachmentPath`: String (optional, trimmed)
  - `createdBy`: ObjectId reference to User (required)
  - `timestamps`: Automatic createdAt and updatedAt fields

### 2. Assignment Controller (`backend/controllers/assignments.js`)
All controller functions use `catchAsync` wrapper for error handling.

#### `createAssignment`
- **Route:** POST `/api/v1/assignments`
- **Access:** Teachers and Homeroom Teachers only
- **Validation:**
  - Verifies ClassSubject exists
  - Verifies requesting teacher is assigned to the ClassSubject
  - Handles optional file attachment via multer
- **Response:** 201 with created assignment (populated references)

#### `getAssignments`
- **Route:** GET `/api/v1/assignments`
- **Access:** All authenticated users
- **Features:**
  - Optional filtering by `classSubjectId` query parameter
  - **Sorts by deadline ascending** (earliest deadline first) ✅
  - Returns populated references
- **Response:** 200 with array of assignments and count

#### `getAssignmentById`
- **Route:** GET `/api/v1/assignments/:id`
- **Access:** All authenticated users
- **Response:** 200 with single assignment (populated references)

#### `updateAssignment`
- **Route:** PUT `/api/v1/assignments/:id`
- **Access:** Teachers and Homeroom Teachers only (must own the assignment)
- **Features:**
  - Updates title, description, deadline (optional)
  - Handles optional file attachment replacement
  - Uses `requireOwnership` middleware for authorization
- **Response:** 200 with updated assignment

#### `deleteAssignment`
- **Route:** DELETE `/api/v1/assignments/:id`
- **Access:** Teachers and Homeroom Teachers only (must own the assignment)
- **Features:**
  - Uses `requireOwnership` middleware for authorization
- **Response:** 200 with success message

### 3. Assignment Routes (`backend/routes/assignments.js`)
All routes are prefixed with `/api/v1` and protected by `requireAuth` middleware.

**Route Configuration:**
```javascript
POST   /api/v1/assignments          - Create (Teachers only, with file upload)
GET    /api/v1/assignments          - List all (All authenticated users)
GET    /api/v1/assignments/:id      - Get one (All authenticated users)
PUT    /api/v1/assignments/:id      - Update (Owner only, with file upload)
DELETE /api/v1/assignments/:id      - Delete (Owner only)
```

**Middleware Stack:**
- `requireAuth`: Ensures user is authenticated
- `requireRole("Teacher", "Homeroom_Teacher")`: Restricts to teacher roles
- `requireOwnership(Assignment, "createdBy")`: Verifies ownership for update/delete
- `uploadFile.single("file")`: Handles optional file uploads

### 4. Route Registration
Routes are automatically loaded by the server via the dynamic route loader in `server.js`:
```javascript
readdirSync('./routes').map(async (route) => {
  const routeModule = await import(`./routes/${route}`);
  app.use('/api/v1', routeModule.default);
});
```

## Testing

### Unit Tests (`backend/tests/unit/assignment.model.test.js`)
✅ **9 tests passing**
- Creates assignment with all required fields
- Creates assignment with optional attachmentPath
- Validates required field: classSubject
- Validates required field: title
- Validates required field: deadline
- Validates required field: createdBy
- Trims whitespace from title
- Populates classSubject reference
- Populates createdBy reference

### Integration Tests (`backend/tests/integration/assignments.test.js`)
✅ **19 tests passing**

**POST /api/v1/assignments:**
- Creates assignment with all required fields
- Creates assignment with optional file attachment
- Fails when teacher not assigned to ClassSubject
- Fails when student tries to create
- Fails when required fields missing
- Fails when ClassSubject doesn't exist

**GET /api/v1/assignments:**
- Gets all assignments sorted by deadline ascending ✅
- Filters assignments by classSubjectId
- Allows students to view assignments

**GET /api/v1/assignments/:id:**
- Gets single assignment by ID
- Returns 404 for non-existent assignment

**PUT /api/v1/assignments/:id:**
- Updates assignment title
- Updates assignment description
- Updates assignment deadline
- Fails when non-owner tries to update
- Fails when student tries to update

**DELETE /api/v1/assignments/:id:**
- Deletes assignment when owner
- Fails when non-owner tries to delete
- Fails when student tries to delete

### Test Results
```
Test Suites: 2 passed, 2 total
Tests:       28 passed, 28 total
Time:        9.885 s
```

## Requirements Validation

### Requirement 6.1: Teachers can create assignments
✅ Implemented via `createAssignment` controller
- Teachers can create assignments for their assigned ClassSubjects
- Supports title, description, deadline, and optional file attachments
- Validates teacher authorization for the ClassSubject

### Requirement 6.2: Assignments have deadlines and attachments
✅ Implemented in Assignment model
- `deadline` field (required, Date type)
- `attachmentPath` field (optional, String type)
- File upload handled via multer middleware

### Requirement 6.3: Students can view assignments
✅ Implemented via `getAssignments` and `getAssignmentById`
- All authenticated users (including students) can view assignments
- Assignments sorted by deadline ascending (earliest first)
- Optional filtering by classSubjectId

## Key Features

1. **Authorization:**
   - Role-based access control (Teachers only for create/update/delete)
   - Ownership verification for update/delete operations
   - Students can view but not modify assignments

2. **File Handling:**
   - Optional file attachments via multer
   - Supports multiple file types (PDF, Word, Excel, images, text)
   - 20 MB file size limit
   - Unique filename generation to prevent conflicts

3. **Data Integrity:**
   - Validates ClassSubject existence
   - Verifies teacher assignment to ClassSubject
   - Automatic timestamps (createdAt, updatedAt)
   - Reference population for related data

4. **Sorting:**
   - Assignments sorted by deadline ascending (earliest deadline first)
   - Ensures students see urgent assignments first

## Files Modified/Created

### Created:
- `backend/models/assignment.js`
- `backend/controllers/assignments.js`
- `backend/routes/assignments.js`
- `backend/tests/unit/assignment.model.test.js`
- `backend/tests/integration/assignments.test.js`

### Modified:
- None (routes auto-loaded by server.js)

## Dependencies Used
- **mongoose**: Database modeling and queries
- **multer**: File upload handling
- **express**: Routing and middleware
- **jsonwebtoken**: Authentication (via requireAuth middleware)
- **jest**: Testing framework
- **supertest**: HTTP testing

## Conclusion
Task 3.1 has been successfully completed with full implementation of the Assignment model, CRUD API, and comprehensive test coverage. All requirements (6.1, 6.2, 6.3) have been validated and all 28 tests are passing.
