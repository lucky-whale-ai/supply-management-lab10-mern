import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, errorMessage } from "../api.js";
import { ManagedFormField } from "../components/ManagedFormField.jsx";
import { Notice } from "../components/Notice.jsx";
import { orderSchema } from "../deliveryFormSchemas.js";
import { entities, initialDraft } from "../entities.js";
import { useLookups } from "../hooks/useLookups.js";

const config = entities.orders;

export function OrderForm() {
  const { id } = useParams();
  const { state: locationState } = useLocation();
  const returnTo = locationState?.returnTo || "/orders";
  const navigate = useNavigate();
  const [loadedId, setLoadedId] = useState(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setRequestError] = useState("");
  const { lookups, lookupError, lookupLoading } = useLookups(config.lookupResources);
  const { control, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({
    defaultValues: initialDraft(config),
    resolver: zodResolver(orderSchema),
  });

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    setLoading(true);
    setLoadedId(null);
    setRequestError("");

    async function loadOrder() {
      try {
        const { data } = await api.get(`/orders/${id}`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const draft = initialDraft(config, data);
        reset({ ...draft, productId: String(draft.productId), plannedQuantity: String(draft.plannedQuantity) });
        setLoadedId(id);
      } catch (failure) {
        if (!controller.signal.aborted) setRequestError(errorMessage(failure));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadOrder();
    return () => controller.abort();
  }, [id, reset]);

  async function save(values) {
    setRequestError("");
    try {
      const { data } = await api.get(`/products/${values.productId}/exists`);
      if (!data.exists) {
        setError("productId", { type: "server", message: "Выбранный товар больше не существует." });
        return;
      }
    } catch (error) {
      setError("root.productCheck", { message: errorMessage(error) });
      return;
    }
    try {
      if (id) {
        await api.put(`/orders/${id}`, values);
      } else {
        await api.post("/orders", values);
      }
      navigate(returnTo, { state: { notice: id ? "Изменения сохранены." : "Запись добавлена." } });
    } catch (failure) {
      setRequestError(errorMessage(failure));
    }
  }

  const waiting = Boolean(id) && (loading || loadedId !== id);
  return (
    <section>
      <Link className="back-link" to={returnTo}>← Заказы</Link>
      <div className="page-heading"><div><p className="eyebrow">Заказы</p><h1>{id ? "Изменить заказ" : "Добавить заказ"}</h1><p className="page-description">Обязательные поля отмечены звёздочкой.</p></div></div>
      <Notice error>{error || lookupError || errors.root?.productCheck?.message}</Notice>
      {waiting ? <p className="panel">{loading ? "Загрузка записи…" : "Запись недоступна. Проверьте адрес или вернитесь к списку."}</p> : (
        <form className="panel edit-form" onSubmit={handleSubmit(save)} noValidate>
          <fieldset disabled={isSubmitting || lookupLoading || Boolean(lookupError)}>
            <legend className="visually-hidden">Данные заказа</legend>
            <div className="form-grid">
              {config.fields.map((field) => <ManagedFormField key={field.name} field={field} control={control} lookups={lookups} />)}
            </div>
            <div className="form-actions"><button className="button" type="submit">{isSubmitting ? "Сохранение…" : "Сохранить"}</button><Link className="button button-secondary" to={returnTo}>Отмена</Link></div>
          </fieldset>
        </form>
      )}
    </section>
  );
}
