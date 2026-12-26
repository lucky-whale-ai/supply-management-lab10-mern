import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { entities } from "../entities.js";
import { api, errorMessage } from "../api.js";
import { Notice } from "../components/Notice.jsx";
import { ProductPhoto } from "../components/ProductPhoto.jsx";

export function EntityDetails({ resource, isAdmin }) {
  const { id: routeId } = useParams();
  const id = routeId.toLowerCase();
  const navigate = useNavigate();
  const location = useLocation();
  const config = entities[resource];
  const returnTo = location.state?.returnTo || `/${resource}`;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const record = data?.id === id ? data : null;
  const positions = [...(record?.items || [])].sort((a, b) => a.id.localeCompare(b.id));

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setLoading(true);
    setError("");

    async function loadRecord() {
      try {
        const { data } = await api.get(`/${resource}/${id}`, { signal: controller.signal });
        if (!controller.signal.aborted) setData(data);
      } catch (error) {
        if (!controller.signal.aborted) setError(errorMessage(error));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadRecord();
    return () => controller.abort();
  }, [resource, id]);

  async function removeRecord() {
    if (!window.confirm(`Удалить ${config.singular} №${id}?${config.deleteWarning || ""}`)) return;
    setSaving(true);
    setError("");
    try {
      await api.delete(`/${resource}/${id}`);
      navigate(returnTo, { state: { notice: "Запись удалена." } });
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const product = resource === "products" ? record
    : record?.product || record?.order?.product || positions[0]?.order?.product;
  return (
    <section>
      <Link className="back-link" to={returnTo}>← {config.title}</Link>
      <div className="page-heading"><div><p className="eyebrow">{config.title}</p><h1>Запись №{id}</h1></div></div>
      <Notice error>{error}</Notice>
      {loading ? <p className="panel">Загрузка записи…</p> : !record ? <p className="panel">Запись недоступна. Проверьте адрес или вернитесь к списку.</p> : (
        <>
          <div className="panel details-layout">
            <div>
              <h2>{record.name || record.number || record.contractNumber || "Сведения о позиции"}</h2>
              <dl className="details-list">{config.details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value(record)}</dd></div>)}</dl>
              {isAdmin && <div className="form-actions"><Link className="button" to={`/${resource}/${id}/edit`} state={{ returnTo }}>Изменить</Link><button className="button button-danger" disabled={saving} onClick={removeRecord}>Удалить</button></div>}
            </div>
            <aside className="details-photo">
              {product ? <><ProductPhoto src={product.photo} name={product.name} /><p>{product.name}</p></> : <p className="photo-placeholder">В отгрузке пока нет товаров</p>}
            </aside>
          </div>
          {resource === "shipments" && <section className="panel shipment-content">
            <div className="section-heading"><h2>Состав отгрузки</h2>{isAdmin && <Link to="/shipment-items/new" className="button button-secondary" state={{ returnTo: `/${resource}/${id}` }}>Добавить позицию</Link>}</div>
            {positions.length === 0 && <p>Позиций пока нет.</p>}
            <ul className="shipment-positions">{positions.map((position) => <li key={position.id}><Link to={`/shipment-items/${position.id}`} state={{ returnTo: `/${resource}/${id}` }}>{position.order?.product?.name || `Заказ №${position.orderId}`}</Link><span>{position.order?.contractNumber} · {position.order?.customerName}</span><strong>{position.quantity} шт.</strong></li>)}</ul>
          </section>}
        </>
      )}
    </section>
  );
}
