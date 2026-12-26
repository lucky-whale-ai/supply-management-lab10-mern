import { useEffect, useState } from "react";
import { roles } from "../../shared/account.js";
import { api, errorMessage } from "../api.js";
import { Notice } from "../components/Notice.jsx";

export function Users({ current, setUser }) {
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState({ email: "", role: "" });
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    setError("");
    api.get("/users", { signal: controller.signal, params: { ...filters, page, sort: "email" } })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setUsers(data.users);
        setTotalPages(data.totalPages);
        if (page > data.totalPages) setPage(data.totalPages);
      })
      .catch((failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [page, filters, refresh]);

  function applyFilters(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPage(1);
    setFilters({ email: form.get("email").trim(), role: form.get("role") });
  }

  async function changeRole(user, role) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { data } = await api.put(`/users/${user.id}/role`, { role });
      if (current.id === user.id) {
        setUser(data.user);
        if (data.user.role !== "admin") return;
      }
      setRefresh(value => value + 1);
      setNotice("Роль изменена.");
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function remove(user) {
    if (!window.confirm(`Удалить аккаунт ${user.email}?`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api.delete(`/users/${user.id}`);
      if (current.id === user.id) {
        setUser(null);
        return;
      }
      setRefresh(value => value + 1);
      setNotice("Аккаунт удалён.");
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className="page-heading"><h1>Пользователи</h1></div>
      <Notice>{notice}</Notice>
      <Notice error>{error}</Notice>
      <form className="panel filters-form" onSubmit={applyFilters}>
        <label className="field">Почта <input name="email" maxLength={254} /></label>
        <label className="field">Роль <select name="role"><option value="">Все</option>
          {Object.entries(roles).map(([role, label]) => <option key={role} value={role}>{label}</option>)}
        </select></label>
        <div className="filter-actions"><button className="button" disabled={busy}>Применить</button></div>
      </form>
      <div className="panel table-panel" aria-busy={busy}>
        <div className="table-scroll">
          <table>
            <thead><tr><th scope="col">Почта</th><th scope="col">Роль</th><th scope="col">Действия</th></tr></thead>
            <tbody>{users.map((user) => (
              <tr key={user.id}>
                <td>{user.email}{current.id === user.id && " (вы)"}</td>
                <td><select aria-label={`Роль ${user.email}`} value={user.role} disabled={busy} onChange={(event) => changeRole(user, event.target.value)}>
                  {Object.entries(roles).map(([role, label]) => <option key={role} value={role}>{label}</option>)}
                </select></td>
                <td><button type="button" className="text-button danger" disabled={busy} onClick={() => remove(user)}>Удалить</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {!busy && users.length === 0 && <p className="empty-message">Пользователи не найдены.</p>}
      </div>
      <nav className="pagination" aria-label="Страницы пользователей">
        <button className="button button-secondary" disabled={busy || page === 1} onClick={() => setPage(page - 1)}>Назад</button>
        <span>Страница {page} из {totalPages}</span>
        <button className="button button-secondary" disabled={busy || page >= totalPages} onClick={() => setPage(page + 1)}>Далее</button>
      </nav>
    </section>
  );
}
