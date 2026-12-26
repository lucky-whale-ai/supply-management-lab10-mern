import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setUser as sessionUpdate } from "./store.js";
import { NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { api, errorMessage } from "./api.js";
import { entities } from "./entities.js";
import { EntityList } from "./pages/EntityList.jsx";
import { EntityForm } from "./pages/EntityForm.jsx";
import { EntityDetails } from "./pages/EntityDetails.jsx";
import { NotFound } from "./pages/NotFound.jsx";
import { AuthPage } from "./pages/AuthPage.jsx";
import { Account } from "./pages/Account.jsx";
import { Users } from "./pages/Users.jsx";
import { Analytics } from "./pages/Analytics.jsx";
import { OrderForm } from "./pages/OrderForm.jsx";
import { ShipmentForm } from "./pages/ShipmentForm.jsx";
import { Notice } from "./components/Notice.jsx";

function RequireUser({ user }) {
  const { pathname, search } = useLocation();
  return user ? <Outlet /> : <Navigate to="/login" replace state={{ returnTo: pathname + search }} />;
}

function RequireAdmin({ isAdmin }) {
  return isAdmin ? <Outlet /> : <Notice error>Этот раздел доступен только администратору.</Notice>;
}

export function App() {
  const user = useSelector(state => state.app.user);
  const dispatch = useDispatch();
  const setUser = useCallback(user => dispatch(sessionUpdate(user)), [dispatch]);
  const [checking, setChecking] = useState(true);
  const isAdmin = user?.role === "admin";
  const location = useLocation();
  const navigate = useNavigate();
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get("/auth/me", { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setUser(data.user); })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error.response?.status !== 401) setSessionError(errorMessage(error));
        setUser(null);
      })
      .finally(() => { if (!controller.signal.aborted) setChecking(false); });
    return () => controller.abort();
  }, [location.pathname, setUser]);

  async function logout() {
    setSessionError("");
    try {
      await api.post("/auth/logout", {});
      setUser(null);
      navigate("/login", { replace: true });
    } catch (error) {
      setSessionError(errorMessage(error));
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="container header-content">
          <NavLink to="/products" className="brand">ПРОГРЕСС<span>Завод · поставка товаров</span></NavLink>
          {user && <nav className="main-nav" aria-label="Разделы приложения">
            {Object.entries(entities).map(([resource, config]) => (
              <NavLink key={resource} to={`/${resource}`}>{config.title}</NavLink>
            ))}
            <NavLink to="/analytics">Аналитика</NavLink>
          </nav>}
          {user && <div className="session-actions">
            {isAdmin && <NavLink to="/users">Пользователи</NavLink>}
            <NavLink to="/account">Кабинет</NavLink>
            <button className="text-button" type="button" onClick={logout}>Выйти</button>
          </div>}
        </div>
      </header>
      <main className="container main-content">
        <Notice error>{sessionError}</Notice>
        {checking ? <p role="status">Проверка входа…</p> : <Routes>
          <Route path="/" element={<Navigate to="/products" replace />} />
          <Route path="/login" element={user ? <Navigate to={location.state?.returnTo || "/products"} replace /> : <AuthPage key="login" kind="login" setUser={setUser} />} />
          <Route path="/register" element={user ? <Navigate to="/products" replace /> : <AuthPage key="register" kind="register" />} />
          <Route path="/forgot-password" element={user ? <Navigate to="/account" replace /> : <AuthPage key="reset" kind="reset" />} />
          <Route element={<RequireUser user={user} />}>
            <Route path="/account" element={<Account user={user} setUser={setUser} />} />
            <Route path="/analytics" element={<Analytics />} />
            {Object.keys(entities).map((resource) => (
              <Route key={resource}>
                <Route path={`/${resource}`} element={<EntityList key={resource} resource={resource} isAdmin={isAdmin} />} />
                <Route path={`/${resource}/:id`} element={<EntityDetails key={resource} resource={resource} isAdmin={isAdmin} />} />
              </Route>
            ))}
            <Route element={<RequireAdmin isAdmin={isAdmin} />}>
              <Route path="/users" element={<Users current={user} setUser={setUser} />} />
              <Route path="/orders/new" element={<OrderForm key="order-new" />} />
              <Route path="/orders/:id/edit" element={<OrderForm key="order-edit" />} />
              <Route path="/shipments/new" element={<ShipmentForm />} />
              {Object.keys(entities).map((resource) => (
                <Route key={resource}>
                  {!["orders", "shipments"].includes(resource) && (
                    <Route path={`/${resource}/new`} element={<EntityForm key={`${resource}-new`} resource={resource} />} />
                  )}
                  {resource !== "orders" && (
                    <Route path={`/${resource}/:id/edit`} element={<EntityForm key={`${resource}-edit`} resource={resource} />} />
                  )}
                </Route>
              ))}
            </Route>
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>}
      </main>
      <footer className="site-footer"><div className="container">Завод «Прогресс» · Учёт заказов и отгрузок</div></footer>
    </>
  );
}
