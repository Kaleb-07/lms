import {
	BrowserRouter as Router,
	Route,
	Switch,
	Redirect,
} from 'react-router-dom';
import { useSelector } from 'react-redux';
import { selectUser, selectIsAuthenticated } from '../store/slices/authSlice';
import Navbar from '../components/Navbar/Navbar';
import HomePage from '../pages/HomePage';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import NotFoundPage from '../pages/NotFoundPage';
import ProfilePage from '../pages/ProfilePage';
import DashboardPage from '../pages/DashboardPage';
import StudentDashboard from '../pages/dashboard/StudentDashboard';
import TeacherDashboard from '../pages/dashboard/TeacherDashboard';
import HomeroomDashboard from '../pages/dashboard/HomeroomDashboard';
import AdminDashboard from '../pages/dashboard/AdminDashboard';
import GpaChart from '../pages/analytics/GpaChart';
import AttendanceTrendChart from '../pages/analytics/AttendanceTrendChart';
import ReportCardDownload from '../pages/reports/ReportCardDownload';
import BulkImport from '../pages/admin/BulkImport';
import PrivateRoute from './PrivateRoute';
import RoleGuard from '../components/shared/RoleGuard';
import Footer from '../components/Footer/Footer';
/*TOASTIFY*/
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

/**
 * DashboardRedirect component - redirects /dashboard to the appropriate
 * role-specific dashboard based on the authenticated user's role
 */
const DashboardRedirect = () => {
	const user = useSelector(selectUser);
	const isAuthenticated = useSelector(selectIsAuthenticated);

	if (!isAuthenticated || !user) {
		return <Redirect to="/login" />;
	}

	// Redirect to role-specific dashboard
	switch (user.role) {
		case 'Student':
			return <Redirect to="/dashboard/student" />;
		case 'Teacher':
			return <Redirect to="/dashboard/teacher" />;
		case 'Homeroom_Teacher':
			return <Redirect to="/dashboard/homeroom" />;
		case 'Admin':
			return <Redirect to="/dashboard/admin" />;
		default:
			return <Redirect to="/login" />;
	}
};

const AppRouter = ({ theme, toggleTheme }) => {
	return (
		<Router>
			<ToastContainer position="top-center" />
			<Navbar theme={theme} toggleTheme={toggleTheme} />
			<Switch>
				<Route exact path="/login" component={LoginPage} />
				<Route exact path="/signin">
					<Redirect to="/login" />
				</Route>
				<Route exact path="/register" component={RegisterPage} />
				<Route
					exact
					path="/profile/:username"
					component={ProfilePage}
				/>
				{/* Role-specific dashboard routes */}
				<PrivateRoute
					exact
					path="/dashboard/student"
					component={StudentDashboard}
				/>
				<PrivateRoute
					exact
					path="/dashboard/teacher"
					component={TeacherDashboard}
				/>
				<PrivateRoute
					exact
					path="/dashboard/homeroom"
					component={HomeroomDashboard}
				/>
				<PrivateRoute
					exact
					path="/dashboard/admin"
					component={AdminDashboard}
				/>
				{/* Main dashboard route - redirects to role-specific dashboard */}
				<PrivateRoute
					exact
					path="/dashboard"
					component={DashboardRedirect}
				/>
				{/* Analytics routes - Admin only */}
				<PrivateRoute exact path="/analytics/gpa">
					<RoleGuard roles={['Admin']}>
						<GpaChart />
					</RoleGuard>
				</PrivateRoute>
				<PrivateRoute exact path="/analytics/attendance">
					<RoleGuard roles={['Admin']}>
						<AttendanceTrendChart />
					</RoleGuard>
				</PrivateRoute>
				{/* Reports routes - Admin and Homeroom_Teacher */}
				<PrivateRoute exact path="/reports/download">
					<RoleGuard roles={['Admin', 'Homeroom_Teacher']}>
						<ReportCardDownload />
					</RoleGuard>
				</PrivateRoute>
				{/* Admin routes */}
				<PrivateRoute exact path="/admin/bulk-import">
					<RoleGuard roles={['Admin']}>
						<BulkImport />
					</RoleGuard>
				</PrivateRoute>
				<Route exact path="/" component={HomePage} />
				<Route path="*" component={NotFoundPage} />
			</Switch>
			{/* <Footer /> */}
		</Router>
	);
};

export default AppRouter;
