import { API_ORIGIN } from '../utils/apiOrigin';
import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";

const BaseUrl = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;

/**
 * Custom hook to resolve and auto-select the logged-in user's assigned store from store_master,
 * and fetch the store's active indents.
 */
export const usePharmacyStore = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const userId = user?.id || 1;

  const [stores, setStores] = useState([]);
  const [selectedStoreId, setSelectedStoreIdState] = useState(() => {
    return localStorage.getItem("active_pharmacy_store_id") || "";
  });
  const [selectedStore, setSelectedStore] = useState(null);
  const [storeIndents, setStoreIndents] = useState([]);
  const [pendingIndentsCount, setPendingIndentsCount] = useState(0);
  const [loadingStore, setLoadingStore] = useState(true);

  const setSelectedStoreId = useCallback((id) => {
    const stringId = id ? String(id) : "";
    setSelectedStoreIdState(stringId);
    if (stringId) {
      localStorage.setItem("active_pharmacy_store_id", stringId);
    } else {
      localStorage.removeItem("active_pharmacy_store_id");
    }
  }, []);

  const fetchUserStoreAndIndents = useCallback(async () => {
    setLoadingStore(true);
    try {
      const res = await axios.get(`${BaseUrl}/pharmacy/user-store`, {
        params: {
          user_id: userId,
          hospital_id: hospitalId,
        },
      });

      if (res.data?.success) {
        const { assigned_store, stores: storeList, store_indents, pending_indents_count } = res.data;
        setStores(storeList || []);
        setStoreIndents(store_indents || []);
        setPendingIndentsCount(pending_indents_count || 0);

        // Determine which store to select:
        // 1. If user previously chose a valid store in localStorage, keep it
        // 2. Otherwise auto-select the assigned_store from backend based on user ID
        // 3. Fallback to the first store in the list
        const cachedStoreId = localStorage.getItem("active_pharmacy_store_id");
        const storeExists = (storeList || []).some((s) => String(s.store_id) === String(cachedStoreId));

        if (cachedStoreId && storeExists) {
          const matched = (storeList || []).find((s) => String(s.store_id) === String(cachedStoreId));
          setSelectedStore(matched || null);
          setSelectedStoreIdState(String(cachedStoreId));
        } else if (assigned_store?.store_id) {
          setSelectedStore(assigned_store);
          setSelectedStoreIdState(String(assigned_store.store_id));
          localStorage.setItem("active_pharmacy_store_id", String(assigned_store.store_id));
        } else if (storeList && storeList.length > 0) {
          setSelectedStore(storeList[0]);
          setSelectedStoreIdState(String(storeList[0].store_id));
          localStorage.setItem("active_pharmacy_store_id", String(storeList[0].store_id));
        }
      }
    } catch (err) {
      console.error("Error fetching user assigned store & indents:", err);
    } finally {
      setLoadingStore(false);
    }
  }, [userId, hospitalId]);

  // When selectedStoreId changes, sync the selectedStore object and fetch fresh indents
  useEffect(() => {
    if (!selectedStoreId || stores.length === 0) return;
    const found = stores.find((s) => String(s.store_id) === String(selectedStoreId));
    if (found) {
      setSelectedStore(found);
      // Fetch indents for this newly selected store
      axios
        .get(`${BaseUrl}/pharmacy/store-indents`, {
          params: { store_id: found.store_id },
        })
        .then((resp) => {
          if (resp.data?.success) {
            setStoreIndents(resp.data.data || []);
            setPendingIndentsCount((resp.data.data || []).length);
          }
        })
        .catch((e) => console.error("Error loading store indents:", e));
    }
  }, [selectedStoreId, stores]);

  useEffect(() => {
    fetchUserStoreAndIndents();
  }, [fetchUserStoreAndIndents]);

  return {
    stores,
    selectedStoreId,
    selectedStore,
    setSelectedStoreId,
    storeIndents,
    pendingIndentsCount,
    loadingStore,
    refreshStoreData: fetchUserStoreAndIndents,
  };
};

export default usePharmacyStore;

