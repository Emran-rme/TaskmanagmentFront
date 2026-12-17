import { PersonnelPanel, Shared } from "./pages/Collaboration";
import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import { Provider, useSelector } from "react-redux";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { store, RootState } from "./store";
import { classicView, prefersClassic } from "./lib/appearance";
const Layout = lazy(() =>
  classicView ? import("./classic/Layout") : import("./components/Layout"),
);
import { Loading } from "./components/ui";
import { safeReturnTo, authDestination } from "./lib/returnTo";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(console.error);
const ContextSelect = lazy(() => import("./pages/ContextSelect"));
const Workflows = lazy(() => import("./pages/Workflows"));
const Organization = lazy(() => import("./pages/Organization"));
const MyWork = lazy(() =>
  classicView ? import("./classic/MyWork") : import("./pages/MyWork"),
);
const PersonalTodos = lazy(() => import("./pages/PersonalTodos"));
const Master = lazy(() => import("./pages/Master"));
const ProjectWorkspace = lazy(() => import("./pages/ProjectWorkspace"));
const Login = lazy(() => import("./pages/Login")),
  Dashboard = lazy(() =>
    classicView ? import("./classic/Dashboard") : import("./pages/Dashboard"),
  ),
  Tasks = lazy(() =>
    classicView ? import("./classic/Tasks") : import("./pages/Tasks"),
  ),
  TaskForm = lazy(() => import("./pages/TaskForm")),
  TaskDetail = lazy(() =>
    classicView ? import("./classic/TaskDetail") : import("./pages/TaskDetail"),
  ),
  Calendar = lazy(() => import("./pages/Calendar")),
  Notes = lazy(() => import("./pages/Notes")),
  PersonalCalendar = lazy(() =>
    import("./pages/meetings/Calendar").then((m) => ({
      default: m.PersonalCalendar,
    })),
  ),
  Meetings = lazy(() =>
    classicView ? import("./classic/Meetings") : import("./pages/Meetings"),
  ),
  Gantt = lazy(() => import("./pages/Gantt")),
  Kanban = lazy(() => import("./pages/Kanban")),
  Notifications = lazy(() =>
    classicView
      ? import("./classic/Notifications")
      : import("./pages/Notifications"),
  ),
  Projects = lazy(() =>
    classicView ? import("./classic/Projects") : import("./pages/Projects"),
  ),
  Users = lazy(() => import("./pages/Users")),
  Settings = lazy(() => import("./pages/Settings")),
  Modules = lazy(() => import("./pages/Modules")),
  Trash = lazy(() => import("./pages/Trash"));
function Protected() {
  const { token, user } = useSelector((s: RootState) => s.auth);
  const location = useLocation();
  const target = safeReturnTo(location.pathname);
  const switchView = !!user && classicView !== prefersClassic(user.id);
  React.useEffect(() => {
    if (switchView) window.location.reload();
  }, [switchView]);
  if (switchView) return <Loading fullScreen />;
  if (!token)
    return <Navigate to={authDestination("/login", target)} replace />;
  if (user?.contextRequired)
    return <Navigate to={authDestination("/select-context", target)} replace />;
  return <Layout />;
}
function ContextRoute() {
  const token = useSelector((s: RootState) => s.auth.token);
  const location = useLocation();
  const target = safeReturnTo(
    new URLSearchParams(location.search).get("returnTo"),
  );
  return token ? (
    <ContextSelect />
  ) : (
    <Navigate to={authDestination("/login", target)} replace />
  );
}
function App() {
  return (
    <Suspense fallback={<Loading fullScreen />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="select-context" element={<ContextRoute />} />
        <Route element={<Protected />}>
          <Route path="workflows" element={<Workflows />} />
          <Route path="organization" element={<Organization />} />
          <Route path="master" element={<Master />} />
          <Route path="projects/:projectId/*" element={<ProjectWorkspace />} />
          <Route index element={<Dashboard />} />
          <Route path="inbox" element={<MyWork />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="todos" element={<PersonalTodos />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="tasks/new" element={<TaskForm />} />
          <Route path="tasks/:id/edit" element={<TaskForm />} />
          <Route path="tasks/:id" element={<TaskDetail />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="shared/:id" element={<Shared />} />
          <Route path="notes" element={<Notes />} />
          <Route path="personnel" element={<PersonnelPanel />} />
          <Route path="my-calendar" element={<PersonalCalendar />} />
          <Route path="meetings/:reportId/report" element={<Meetings />} />
          <Route path="meetings" element={<Meetings />} />
          <Route path="gantt" element={<Gantt />} />
          <Route path="kanban" element={<Kanban />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="projects" element={<Projects />} />
          <Route path="users" element={<Users />} />
          <Route path="settings" element={<Settings />} />
          <Route path="modules" element={<Modules />} />
          <Route path="trash" element={<Trash />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Provider store={store}>
      <ToastContainer
        position="top-center"
        theme="colored"
        rtl
        limit={3}
        newestOnTop
        pauseOnHover
        closeOnClick
      />
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  </React.StrictMode>,
);
