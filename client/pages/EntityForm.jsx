import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { entities, initialDraft } from "../entities.js";
import { api, errorMessage } from "../api.js";
import { useLookups } from "../hooks/useLookups.js";
import { FormField } from "../components/FormField.jsx";
import { Notice } from "../components/Notice.jsx";
import { validateDraft } from "../validation.js";

export function EntityForm({ resource }) {
  const { id } = useParams();
  const config = entities[resource];
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = location.state?.returnTo || `/${resource}`;
  const { lookups, lookupError, lookupLoading } = useLookups(config.lookupResources);
  const [draft, setDraft] = useState(() => initialDraft(config));
  const [fieldErrors, setFieldErrors] = useState({});
  const [loadedId, setLoadedId] = useState(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setLoadedId(null);
    setFieldErrors({});

    async function loadRecord() {
      try {
        const { data } = await api.get(`/${resource}/${id}`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setDraft(initialDraft(config, data));
        setLoadedId(id);
      } catch (error) {
        if (!controller.signal.aborted) setError(errorMessage(error));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadRecord();
    return () => controller.abort();
  }, [resource, id, config]);

  function changeField(name, value) {
    setDraft((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: "" }));
    setError("");
  }

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    const errors = validateDraft(config, draft);
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    const values = Object.fromEntries(Object.entries(draft).map(([name, value]) => [name, String(value).trim()]));
    setSaving(true);
    setError("");
    try {
      if (id) {
        await api.put(`/${resource}/${id}`, values);
      } else {
        await api.post(`/${resource}`, values);
      }
      navigate(returnTo, { state: { notice: id ? "Изменения сохранены." : "Запись добавлена." } });
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const waiting = Boolean(id) && (loading || loadedId !== id);
  return (
    <section>
      <Link className="back-link" to={returnTo}> &larr; {config.title}</Link>
      <div className="page-heading"><div><p className="eyebrow">{config.title}</p><h1>{id ? `Изменить ${config.singular}` : `Добавить ${config.singular}`}</h1><p className="page-description">Обязательные поля отмечены звёздочкой.</p></div></div>
      <Notice error>{error || lookupError}</Notice>
      {waiting ? <p className="panel">{loading ? "Загрузка записи…" : "Запись недоступна. Проверьте адрес или вернитесь к списку."}</p> : (
        <form className="panel edit-form" onSubmit={save} noValidate>
          <fieldset disabled={saving || lookupLoading}>
            <legend className="visually-hidden">Данные записи</legend>
            <div className="form-grid">
              {config.fields.map((field) => <FormField key={field.name} field={field} value={draft[field.name]} onChange={changeField} lookups={lookups} error={fieldErrors[field.name]} />)}
            </div>
            <div className="form-actions"><button className="button" type="submit">{saving ? "Сохранение…" : "Сохранить"}</button><Link className="button button-secondary" to={returnTo}>Отмена</Link></div>
          </fieldset>
        </form>
      )}
    </section>
  );
}
