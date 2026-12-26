import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { entities } from "../entities.js";
import { api, errorMessage } from "../api.js";
import { useLookups } from "../hooks/useLookups.js";
import { FormField } from "../components/FormField.jsx";
import { OrdersTable } from "../components/OrdersTable.jsx";
import { Notice } from "../components/Notice.jsx";
import { validateFilters } from "../validation.js";

const emptyList = { items: [], total: 0, totalPages: 1 };

export function EntityList({ resource, isAdmin }) {
  const config = entities[resource];
  const { lookups, lookupError, lookupLoading } = useLookups(config.lookupResources);
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const params = useMemo(() => ({
    page: searchParams.get("page") || "1",
    pageSize: searchParams.get("pageSize") || "10",
    sort: searchParams.get("sort") || "id",
    order: searchParams.get("order") || "asc",
    q: searchParams.get("q") || "",
    ...Object.fromEntries(config.filters.map((field) => [field.name, searchParams.get(field.name) || ""])),
  }), [searchParams, config]);
  const [draft, setDraft] = useState(params);
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [filterError, setFilterError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");
  const returnTo = location.pathname + location.search;
  const loading = result?.params !== params || result?.refresh !== refresh;
  const list = result?.data || emptyList;
  const items = loading ? emptyList.items : list.items;

  useEffect(() => {
    setDraft(params);
  }, [params]);

  useEffect(() => {
    const controller = new AbortController();
    setError("");

    async function loadList() {
      try {
        const { data } = await api.get(`/${resource}`, { params, signal: controller.signal });
        if (controller.signal.aborted) return;
        if (Number(params.page) > data.totalPages) {
          const nextParams = new URLSearchParams(searchParams);
          nextParams.set("page", String(data.totalPages));
          setSearchParams(nextParams, { replace: true });
          return;
        }
        setResult({ params, refresh, data });
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(errorMessage(error));
          setResult({ params, refresh, data: emptyList });
        }
      }
    }

    loadList();
    return () => controller.abort();
  }, [resource, params, refresh, searchParams, setSearchParams]);

  function changeParams(values) {
    setSearchParams(Object.fromEntries(Object.entries(values).filter(([, value]) => value !== "")));
  }

  function changeField(name, value) {
    setDraft((current) => ({ ...current, [name]: value }));
    setFilterError("");
  }

  function applyFilters(event) {
    event.preventDefault();
    const error = validateFilters(draft);
    setFilterError(error);
    if (!error) changeParams({ ...draft, page: "1" });
  }

  async function removeRecord(record) {
    if (!window.confirm(`Удалить ${config.singular} №${record.id}?${config.deleteWarning || ""}`)) return;
    setNotice("");
    setError("");
    setSaving(true);
    try {
      await api.delete(`/${resource}/${record.id}`);
      setNotice("Запись удалена.");
      setRefresh((current) => current + 1);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  function renderActions(record) {
    return (
      <div className="row-actions">
        <Link to={`/${resource}/${record.id}`} state={{ returnTo }}>Подробнее</Link>
        {isAdmin && <>
          <Link to={`/${resource}/${record.id}/edit`} state={{ returnTo }}>Изменить</Link>
          <button className="text-button danger" disabled={saving || loading} onClick={() => removeRecord(record)} type="button">Удалить</button>
        </>}
      </div>
    );
  }

  return (
    <section>
      <div className="page-heading">
        <div><p className="eyebrow">Поставка товаров</p><h1>{config.title}</h1><p className="page-description">{config.description}</p></div>
        {isAdmin && <Link className="button" to={`/${resource}/new`} state={{ returnTo }}>Добавить {config.singular}</Link>}
      </div>
      <Notice>{notice}</Notice>
      <Notice error>{error || lookupError || filterError}</Notice>

      <form className="panel filters-form" onSubmit={applyFilters}>
        <FormField field={{ name: "q", label: "Поиск по нескольким полям", maxLength: 200 }} value={draft.q} onChange={changeField} prefix="filter" />
        {config.filters.map((field) => <FormField key={field.name} field={field} value={draft[field.name]} onChange={changeField} lookups={lookups} prefix="filter" disabled={field.type === "select" && lookupLoading} />)}
        <div className="field">
          <label htmlFor="sort">Сортировка</label>
          <select id="sort" value={draft.sort} onChange={(event) => changeField("sort", event.target.value)}>
            {config.sortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="order">Порядок</label>
          <select id="order" value={draft.order} onChange={(event) => changeField("order", event.target.value)}><option value="asc">По возрастанию</option><option value="desc">По убыванию</option></select>
        </div>
        <div className="filter-actions">
          <button className="button" disabled={loading || saving}>Применить</button>
          <button className="button button-secondary" type="button" onClick={() => { setFilterError(""); setNotice(""); setSearchParams({}); }}>Сбросить</button>
        </div>
      </form>

      <div className="list-toolbar"><p className="result-count" role="status">{loading ? "Загрузка…" : `Найдено записей: ${list.total}`}</p>
        <label className="page-size">На странице <select value={params.pageSize} onChange={(event) => changeParams({ ...params, pageSize: event.target.value, page: "1" })}><option value="5">5</option><option value="10">10</option><option value="20">20</option></select></label>
      </div>
      {resource === "orders" ? (
        <OrdersTable items={items} params={params} onQueryChange={changeParams}
          totalPages={list.totalPages} loading={loading || saving} renderActions={renderActions} />
      ) : (
        <>
          <div className="panel table-panel" aria-busy={loading}>
            <div className="table-scroll">
              <table>
                <thead><tr><th scope="col">№</th>{config.columns.map((column) => <th key={column.label} scope="col">{column.label}</th>)}<th scope="col">Действия</th></tr></thead>
                <tbody>
                  {items.map((record) => <tr key={record.id}>
                    <td>{record.id}</td>
                    {config.columns.map((column) => <td key={column.label}>{column.value(record)}</td>)}
                    <td>{renderActions(record)}</td>
                  </tr>)}
                </tbody>
              </table>
            </div>
            {!loading && list.items.length === 0 && <p className="empty-message">Записей не найдено. Измените условия поиска{isAdmin ? " или добавьте запись." : "."}</p>}
          </div>
          <nav className="pagination" aria-label="Страницы списка">
            <button className="button button-secondary" disabled={loading || saving || Number(params.page) <= 1} onClick={() => changeParams({ ...params, page: String(Number(params.page) - 1) })}>Назад</button>
            <span>Страница {params.page} из {list.totalPages}</span>
            <button className="button button-secondary" disabled={loading || saving || Number(params.page) >= list.totalPages} onClick={() => changeParams({ ...params, page: String(Number(params.page) + 1) })}>Далее</button>
          </nav>
        </>
      )}
    </section>
  );
}
