import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { AppProvider } from "./hooks/useApp";
import AppLayout from "./components/layout/AppLayout";
const Dashboard = lazy(() => import("./pages/Dashboard"));
const CreateProposal = lazy(() => import("./pages/CreateProposal"));
const ProposalDetail = lazy(() => import("./pages/ProposalDetail"));
const Shareholders = lazy(() => import("./pages/Shareholders"));
export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Suspense fallback={<div className="empty">Loading?</div>}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="proposals/create" element={<CreateProposal />} />
              <Route path="elections/create" element={<CreateProposal />} />
              <Route path="proposals/:id" element={<ProposalDetail />} />
              <Route path="elections/:id" element={<ProposalDetail />} />
              <Route path="shareholders" element={<Shareholders />} />
              <Route
                path="*"
                element={
                  <div className="empty">
                    <h1>404</h1>
                    <Link to="/">Home</Link>
                  </div>
                }
              />
            </Route>
          </Routes>
        </Suspense>
      </AppProvider>
    </BrowserRouter>
  );
}
