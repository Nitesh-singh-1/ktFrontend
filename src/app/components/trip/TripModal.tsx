"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  CreateTripRequest,
  ShipmentDto,
  VehicleLookupItem,
  DriverLookupItem,
  LocationLookupItem,
} from "@/types/tms";
import { PaymentTerm } from "@/types/shipment";
import { tripService } from "services/tripService";
import { fleetService } from "services/fleetService";
import SearchableSelect from "../ui/SearchableSelect";
import { sanitizeMobile, validateMobile } from "@/utils/validation";
import { 
  Truck, 
  X, 
  AlertTriangle, 
  Search, 
  Zap, 
  ClipboardList, 
  Package, 
  Scale, 
  Trash2, 
  MapPin, 
  Check 
} from "lucide-react";

interface TripModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export default function TripModal({ isOpen, onClose, onSaved }: TripModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Form Fields
  const [tripNo, setTripNo] = useState("");
  const [tripDate, setTripDate] = useState(new Date().toISOString().split("T")[0]);
  const [vehicleNo, setVehicleNo] = useState("");
  const [vehicleId, setVehicleId] = useState<number | undefined>(undefined);
  const [driverName, setDriverName] = useState("");
  const [voiceDriverName, setVoiceDriverName] = useState(""); // Voice Driver / Co-Driver
  const [driverMobile, setDriverMobile] = useState("");
  const [driverId, setDriverId] = useState<number | undefined>(undefined);
  const [originLocationName, setOriginLocationName] = useState("Zero Mile, Pahari, Patna-7");
  const [originLocationId, setOriginLocationId] = useState<number | undefined>(undefined);
  const [destinationLocationName, setDestinationLocationName] = useState("");
  const [destinationLocationId, setDestinationLocationId] = useState<number | undefined>(undefined);
  const [startOdometer, setStartOdometer] = useState<number>(0);
  const [sealNo, setSealNo] = useState("");
  const [driverAdvanceCash, setDriverAdvanceCash] = useState<number>(0);
  const [driverAdvanceFuel, setDriverAdvanceFuel] = useState<number>(0);
  const [remarks, setRemarks] = useState("");

  // Available shipments to load
  const [availableShipments, setAvailableShipments] = useState<ShipmentDto[]>([]);
  const [selectedShipmentIds, setSelectedShipmentIds] = useState<number[]>([]);
  const [loadingShipments, setLoadingShipments] = useState(false);

  // Search filter for unassigned bilties
  const [biltySearchQuery, setBiltySearchQuery] = useState("");

  useEffect(() => {
    if (isOpen) {
      resetForm();
      fetchShipments();
    }
  }, [isOpen]);

  const resetForm = () => {
    setTripNo("");
    setTripDate(new Date().toISOString().split("T")[0]);
    setVehicleNo("");
    setVehicleId(undefined);
    setDriverName("");
    setVoiceDriverName("");
    setDriverMobile("");
    setDriverId(undefined);
    setOriginLocationName("Zero Mile, Pahari, Patna-7");
    setOriginLocationId(undefined);
    setDestinationLocationName("");
    setDestinationLocationId(undefined);
    setStartOdometer(0);
    setSealNo("");
    setDriverAdvanceCash(0);
    setDriverAdvanceFuel(0);
    setRemarks("");
    setSelectedShipmentIds([]);
    setBiltySearchQuery("");
    setError("");
  };

  const fetchShipments = async () => {
    try {
      setLoadingShipments(true);
      const list = await tripService.getUnmanifestedShipments();
      setAvailableShipments(list || []);
    } catch (err) {
      console.error("Fetch unmanifested shipments error:", err);
    } finally {
      setLoadingShipments(false);
    }
  };

  if (!isOpen) return null;

  const toggleShipmentSelection = (id: number) => {
    if (selectedShipmentIds.includes(id)) {
      setSelectedShipmentIds(selectedShipmentIds.filter((sId) => sId !== id));
    } else {
      setSelectedShipmentIds([...selectedShipmentIds, id]);
    }
  };

  const addShipmentById = (id: number) => {
    if (!selectedShipmentIds.includes(id)) {
      setSelectedShipmentIds([...selectedShipmentIds, id]);
    }
  };

  const removeShipmentById = (id: number) => {
    setSelectedShipmentIds(selectedShipmentIds.filter((sId) => sId !== id));
  };

  const selectAllShipments = () => {
    if (selectedShipmentIds.length === availableShipments.length) {
      setSelectedShipmentIds([]);
    } else {
      setSelectedShipmentIds(availableShipments.map((s) => s.id));
    }
  };

  // Computations
  const selectedShipments = availableShipments.filter((s) => selectedShipmentIds.includes(s.id));
  const unselectedShipments = availableShipments.filter((s) => !selectedShipmentIds.includes(s.id));

  // Filtered dropdown list of unselected bilties
  const filteredAvailableBilties = unselectedShipments.filter((s) => {
    if (!biltySearchQuery.trim()) return true;
    const q = biltySearchQuery.toLowerCase();
    return (
      s.shipmentNo.toLowerCase().includes(q) ||
      (s.invoiceNo && s.invoiceNo.toLowerCase().includes(q)) ||
      (s.consignorName && s.consignorName.toLowerCase().includes(q)) ||
      (s.consigneeName && s.consigneeName.toLowerCase().includes(q)) ||
      (s.toLocation && s.toLocation.toLowerCase().includes(q))
    );
  });

  const totalLoadedWeightKg = selectedShipments.reduce((sum, s) => {
    const w = s.items?.reduce((wSum, it) => wSum + (Number(it.weight) || 0), 0) || 0;
    return sum + w;
  }, 0);

  const totalLoadedPackages = selectedShipments.reduce((sum, s) => {
    const p = s.items?.reduce((pSum, it) => pSum + (Number(it.quantity) || 1), 0) || 1;
    return sum + p;
  }, 0);

  // GrandTotal is the authoritative customer-facing amount (freight + hamali + ST + ...).
  // Freight alone is a sub-component. When grandTotal exists it must win.
  const biltyAmountOf = (s: ShipmentDto) =>
    Number(s.grandTotal) > 0 ? Number(s.grandTotal) : (Number(s.totalFreight) || 0);

  const totalPaidFreight = selectedShipments
    .filter((s) => s.paymentTerm === PaymentTerm.Paid)
    .reduce((sum, s) => sum + biltyAmountOf(s), 0);

  const totalToPayFreight = selectedShipments
    .filter((s) => s.paymentTerm === PaymentTerm.ToPay)
    .reduce((sum, s) => sum + biltyAmountOf(s), 0);

  const totalTbbFreight = selectedShipments
    .filter((s) => s.paymentTerm === PaymentTerm.TBB)
    .reduce((sum, s) => sum + biltyAmountOf(s), 0);

  const totalLoadedFreight = selectedShipments.reduce(
    (sum, s) => sum + biltyAmountOf(s),
    0
  );

  const getPaymentTermLabel = (term: PaymentTerm) => {
    switch (term) {
      case PaymentTerm.Paid:
        return { label: "PAID", class: "bg-fp-primary-soft text-fp-success border-fp-success/30" };
      case PaymentTerm.TBB:
        return { label: "TBB", class: "bg-blue-50 dark:bg-blue-950/30 text-fp-info border-fp-info/30" };
      case PaymentTerm.ToPay:
      default:
        return { label: "TO PAY", class: "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-fp-accent/30" };
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleNo.trim()) {
      setError("Assigned Vehicle / Lorry Number is required.");
      return;
    }
    if (!destinationLocationName.trim()) {
      setError("Destination Route / Station (Point B) is required.");
      return;
    }

    const mobErr = validateMobile(driverMobile, "Driver mobile");
    if (mobErr) {
      setError(mobErr);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const combinedRemarks = [
        voiceDriverName.trim() ? `Voice Driver: ${voiceDriverName.trim()}` : "",
        remarks.trim(),
      ]
        .filter(Boolean)
        .join(" | ");

      const payload: CreateTripRequest = {
        tripNo: tripNo.trim() || undefined,
        tripDate,
        vehicleId,
        vehicleNo: vehicleNo.trim().toUpperCase(),
        driverId,
        driverName: driverName.trim() || undefined,
        driverMobile: driverMobile.trim() || undefined,
        originLocationId,
        originLocationName: originLocationName.trim() || undefined,
        destinationLocationId,
        destinationLocationName: destinationLocationName.trim() || undefined,
        startOdometer: Number(startOdometer) || 0,
        sealNo: sealNo.trim() || undefined,
        driverAdvanceCash: Number(driverAdvanceCash) || 0,
        driverAdvanceFuel: Number(driverAdvanceFuel) || 0,
        remarks: combinedRemarks || undefined,
        shipmentIdsToLoad: selectedShipmentIds.length > 0 ? selectedShipmentIds : undefined,
      };

      const res = await tripService.createTrip(payload);
      if (res?.success || res?.data || (res as any)?.id || (res as any)?.tripNo) {
        onSaved();
        onClose();
      } else {
        setError(res?.message || "Failed to create LR / Truck Challan.");
      }
    } catch (err: any) {
      console.error("Create trip error:", err);
      setError(err?.message || "Failed to create LR / Truck Challan.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-fp-border dark:border-slate-800 w-full max-w-5xl overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-fp-border-light dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-fp-primary-soft text-fp-primary rounded-lg">
                <Truck className="w-4 h-4 text-fp-primary" />
              </span>
              <h2 className="text-base font-bold text-fp-text-primary dark:text-white uppercase tracking-tight">
                Create LR / Truck Challan (Vehicle Movement)
              </h2>
              <span className="text-[10px] font-bold px-2.5 py-0.5 bg-fp-primary-soft text-fp-primary-dark border border-fp-border rounded-full">
                Step 3: Point A → Point B
              </span>
            </div>
            <p className="text-xs text-fp-text-secondary dark:text-slate-400 mt-0.5">
              Assign truck details, route (Origin to Destination), and attach multiple booked Bilties/GRs to this single vehicle.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-fp-text-muted hover:text-fp-text-primary dark:hover:text-white rounded-lg hover:bg-fp-background dark:hover:bg-slate-800 transition cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
          {error && (
            <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-fp-error shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Challan Meta & Route (Point A to Point B) */}
          <div className="bg-fp-background dark:bg-slate-800/40 p-4 rounded-xl border border-fp-border-light dark:border-slate-700 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-300 flex items-center gap-1.5 border-b border-fp-border-light dark:border-slate-700 pb-2">
              <MapPin className="w-4 h-4 text-fp-primary" /> 1. Challan Details & Route (Point A → Point B)
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

              {/* Challan Date */}
              <div>
                <label className="block text-xs font-semibold text-fp-text-primary dark:text-slate-300 mb-1">
                  Challan Date *
                </label>
                <input
                  type="date"
                  required
                  value={tripDate}
                  onChange={(e) => setTripDate(e.target.value)}
                  className="w-full h-10 px-3.5 py-2 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-medium text-fp-text-primary dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary cursor-pointer"
                />
              </div>

              {/* Point A: Origin Station */}
              <div>
                <label className="block text-xs font-semibold text-fp-text-primary dark:text-slate-300 mb-1">
                  From (Point A / Origin Hub) *
                </label>
                <SearchableSelect<LocationLookupItem>
                  value={originLocationName}
                  placeholder="Search Origin (e.g. Zero Mile, Pahari)..."
                  onSearch={(q) => fleetService.lookupLocations(q)}
                  getItemKey={(l) => l.id}
                  getItemLabel={(l) => l.name}
                  onChangeText={setOriginLocationName}
                  onSelect={(l) => {
                    setOriginLocationId(l.id);
                    setOriginLocationName(l.name);
                  }}
                />
              </div>

              {/* Point B: Destination Station / Route */}
              <div>
                <label className="block text-xs font-semibold text-fp-text-primary dark:text-slate-300 mb-1">
                  To (Point B / Destination Hub) *
                </label>
                <SearchableSelect<LocationLookupItem>
                  value={destinationLocationName}
                  placeholder="Search Destination (e.g. Gaya, Mumbai)..."
                  onSearch={(q) => fleetService.lookupLocations(q)}
                  getItemKey={(l) => l.id}
                  getItemLabel={(l) => l.name}
                  onChangeText={setDestinationLocationName}
                  onSelect={(l) => {
                    setDestinationLocationId(l.id);
                    setDestinationLocationName(l.name);
                  }}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Truck & Driver Crew Assignment */}
          <div className="bg-fp-background dark:bg-slate-800/40 p-4 rounded-xl border border-fp-border-light dark:border-slate-700 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-300 flex items-center gap-1.5 border-b border-fp-border-light dark:border-slate-700 pb-2">
              <Truck className="w-4 h-4 text-fp-primary" /> 2. Truck & Crew Details
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              {/* Lorry No */}
              <div>
                <label className="block text-xs font-semibold text-fp-text-primary dark:text-slate-300 mb-1">
                  Assigned Lorry / Truck No *
                </label>
                <SearchableSelect<VehicleLookupItem>
                  value={vehicleNo}
                  placeholder="Search Lorry (e.g. BR01-8778)..."
                  onSearch={(q) => fleetService.lookupVehicles(q)}
                  getItemKey={(v) => v.id}
                  getItemLabel={(v) => v.vehicleNo}
                  onChangeText={(t) => setVehicleNo(t.toUpperCase())}
                  onSelect={(v) => {
                    setVehicleId(v.id);
                    setVehicleNo(v.vehicleNo);
                    if (v.driverName) setDriverName(v.driverName);
                    if (v.driverMobile) setDriverMobile(v.driverMobile);
                  }}
                  renderItem={(v) => (
                    <div className="flex items-center justify-between w-full">
                      <span className="font-mono font-bold text-fp-text-primary dark:text-white">
                        {v.vehicleNo}
                      </span>
                      <span className="text-[10px] text-fp-text-secondary">{v.vehicleType}</span>
                    </div>
                  )}
                />
              </div>

              {/* Main Driver Name */}
              <div>
                <label className="block text-xs font-semibold text-fp-text-primary dark:text-slate-300 mb-1">
                  Driver Name
                </label>
                <SearchableSelect<DriverLookupItem>
                  value={driverName}
                  placeholder="Search Driver..."
                  onSearch={(q) => fleetService.lookupDrivers(q)}
                  getItemKey={(d) => d.id}
                  getItemLabel={(d) => d.name}
                  onChangeText={setDriverName}
                  onSelect={(d) => {
                    setDriverId(d.id);
                    setDriverName(d.name);
                    if (d.mobile) setDriverMobile(d.mobile);
                  }}
                />
              </div>

              {/* Voice Driver / Co-Driver */}
              <div>
                <label className="block text-xs font-semibold text-fp-text-primary dark:text-slate-300 mb-1">
                  Voice Driver (Co-Driver / Helper)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Pappu Kumar"
                  value={voiceDriverName}
                  onChange={(e) => setVoiceDriverName(e.target.value)}
                  className="w-full h-10 px-3.5 py-2 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-medium text-fp-text-primary dark:text-slate-100 placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary"
                />
              </div>

              {/* Driver Mobile */}
              <div>
                <label className="block text-xs font-semibold text-fp-text-primary dark:text-slate-300 mb-1">
                  Driver Mobile
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  inputMode="numeric"
                  placeholder="9876543210"
                  value={driverMobile}
                  onChange={(e) => setDriverMobile(sanitizeMobile(e.target.value))}
                  className="w-full h-10 px-3.5 py-2 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-mono font-medium text-fp-text-primary dark:text-slate-100 placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary"
                />
              </div>
            </div>

            {/* Advances & Seal */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-fp-text-primary dark:text-slate-300 mb-1">
                  Driver Cash Advance (₹)
                </label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={driverAdvanceCash === 0 ? "" : driverAdvanceCash}
                  onChange={(e) => setDriverAdvanceCash(parseFloat(e.target.value) || 0)}
                  className="w-full h-10 px-3.5 py-2 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-fp-text-primary dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-fp-text-primary dark:text-slate-300 mb-1">
                  Diesel / Fuel Advance (₹)
                </label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={driverAdvanceFuel === 0 ? "" : driverAdvanceFuel}
                  onChange={(e) => setDriverAdvanceFuel(parseFloat(e.target.value) || 0)}
                  className="w-full h-10 px-3.5 py-2 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-fp-text-primary dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-fp-text-primary dark:text-slate-300 mb-1">
                  Start Odometer (Km)
                </label>
                <input
                  type="number"
                  placeholder="0"
                  value={startOdometer === 0 ? "" : startOdometer}
                  onChange={(e) => setStartOdometer(parseFloat(e.target.value) || 0)}
                  className="w-full h-10 px-3.5 py-2 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-fp-text-primary dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-fp-text-primary dark:text-slate-300 mb-1">
                  Truck Seal No
                </label>
                <input
                  type="text"
                  placeholder="e.g. SEAL-9821"
                  value={sealNo}
                  onChange={(e) => setSealNo(e.target.value)}
                  className="w-full h-10 px-3.5 py-2 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-mono font-medium text-fp-text-primary dark:text-slate-100 placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Bilty/GR Selector Dropdown & Batch Loading */}
          <div className="border border-fp-border-light dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs space-y-0">
            {/* Dropdown Header Bar */}
            <div className="p-4 bg-fp-background dark:bg-slate-800/60 border-b border-fp-border-light dark:border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-fp-primary" />
                  <span className="text-xs font-bold uppercase tracking-wider text-fp-text-primary dark:text-slate-200">
                    3. Load Bilties / GRs to this Truck
                  </span>
                  <span className="text-xs font-bold px-2.5 py-0.5 bg-fp-primary text-white rounded-full">
                    {selectedShipmentIds.length} Bilties Attached
                  </span>
                </div>
                <p className="text-[11px] text-fp-text-secondary dark:text-slate-400 mt-0.5">
                  Select created Bilties from the searchable dropdown or check them below to load onto this truck.
                </p>
              </div>

              {/* Searchable Dropdown for Quick Add */}
              <div className="w-full md:w-80">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search Bilty No, Party, Destination..."
                    value={biltySearchQuery}
                    onChange={(e) => setBiltySearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-medium text-fp-text-primary dark:text-white placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary"
                  />
                  <Search className="w-3.5 h-3.5 text-fp-text-muted absolute left-2.5 top-2.5" />
                </div>
              </div>
            </div>

            {/* Quick Dropdown Picker Box if searching or unselected available */}
            {biltySearchQuery.trim() && filteredAvailableBilties.length > 0 && (
              <div className="p-3 bg-amber-50/60 dark:bg-slate-800 border-b border-fp-border-light dark:border-slate-700 max-h-40 overflow-y-auto space-y-1.5">
                <div className="text-[11px] font-bold text-fp-text-secondary dark:text-slate-400">
                  Search Results ({filteredAvailableBilties.length} unassigned Bilties found):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {filteredAvailableBilties.map((bilty) => {
                    const pkgs = bilty.items?.reduce((pSum, it) => pSum + (Number(it.quantity) || 1), 0) || 1;
                    const biltyAmt = Number(bilty.grandTotal) > 0 ? Number(bilty.grandTotal) : (Number(bilty.totalFreight) || 0);
                    const goodsVal = Number(bilty.goodsValue) || 0;
                    return (
                      <button
                        key={bilty.id}
                        type="button"
                        onClick={() => {
                          addShipmentById(bilty.id);
                          setBiltySearchQuery("");
                        }}
                        className="p-2.5 bg-white dark:bg-slate-800/60 hover:bg-fp-primary-soft/50 dark:hover:bg-slate-800 border border-fp-border-light dark:border-slate-700 rounded-lg text-left flex items-center justify-between transition cursor-pointer"
                      >
                        <div>
                          <div className="font-mono font-bold text-xs text-fp-primary">
                            + Bill #{bilty.shipmentNo}
                          </div>
                          <div className="text-[10px] text-fp-text-secondary dark:text-slate-300 truncate max-w-[200px]">
                            {bilty.consignorName} → {bilty.consigneeName} ({bilty.toLocation})
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-bold text-[11px] text-fp-primary-dark">
                            Value: ₹{goodsVal.toLocaleString("en-IN")}
                          </div>
                          <div className="text-[10px] text-fp-text-secondary font-semibold">
                            Grand Total: ₹{biltyAmt.toLocaleString("en-IN")} • {pkgs} PKG
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Loaded Bilties Table */}
            <div className="p-0">
              <div className="px-4 py-2 bg-fp-background dark:bg-slate-800/80 border-b border-fp-border-light dark:border-slate-700 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-fp-text-secondary dark:text-slate-300">
                  Loaded Bilties on Lorry ({selectedShipments.length})
                </span>

                {availableShipments.length > 0 && (
                  <button
                    type="button"
                    onClick={selectAllShipments}
                    className="text-xs font-bold text-fp-primary hover:text-fp-primary-dark hover:underline cursor-pointer"
                  >
                    {selectedShipmentIds.length === availableShipments.length
                      ? "Deselect All"
                      : "Batch Load All Available Bilties"}
                  </button>
                )}
              </div>

              {selectedShipments.length === 0 ? (
                <div className="p-8 text-center space-y-2 bg-white dark:bg-slate-900">
                  <div className="w-12 h-12 rounded-2xl bg-fp-primary-soft dark:bg-slate-800 text-fp-primary flex items-center justify-center mx-auto mb-2">
                    <ClipboardList className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-bold text-fp-text-primary dark:text-slate-300">
                    No Bilties Loaded onto this Truck Yet
                  </p>
                  <p className="text-[11px] text-fp-text-muted max-w-sm mx-auto">
                    Use the search bar above or check available bilties below to assign them to this truck run.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto bg-white dark:bg-slate-900">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-fp-background dark:bg-slate-800/60 text-fp-text-secondary dark:text-slate-300 font-semibold border-b border-fp-border-light dark:border-slate-700">
                        <th className="py-2.5 px-3 w-10 text-center">#</th>
                        <th className="py-2.5 px-3 min-w-[110px]">Bill No (GR)</th>
                        <th className="py-2.5 px-3 min-w-[70px] text-center">Qty (Pkgs)</th>
                        <th className="py-2.5 px-3 min-w-[110px]">From</th>
                        <th className="py-2.5 px-3 min-w-[120px] text-right">Bilty Goods Value (₹)</th>
                        <th className="py-2.5 px-3 min-w-[110px] text-right">Grand Total (₹)</th>
                        <th className="py-2.5 px-3 min-w-[100px] text-center">Payment Term</th>
                        <th className="py-2.5 px-3 min-w-[180px]">Consignee (Receiver)</th>
                        <th className="py-2.5 px-3 w-16 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-fp-border-light dark:divide-slate-800">
                      {selectedShipments.map((s, idx) => {
                        const pkgs = s.items?.reduce((pSum, it) => pSum + (Number(it.quantity) || 1), 0) || 1;
                        const paymentBadge = getPaymentTermLabel(s.paymentTerm);
                        const biltyAmt = Number(s.grandTotal) > 0 ? Number(s.grandTotal) : (Number(s.totalFreight) || 0);
                        const goodsVal = Number(s.goodsValue) || 0;

                        return (
                          <tr
                            key={s.id}
                            className="hover:bg-fp-primary-wash dark:hover:bg-slate-800/40 transition"
                          >
                            <td className="py-2.5 px-3 text-center text-fp-text-muted font-bold">{idx + 1}</td>
                            <td className="py-2.5 px-3 font-mono font-bold text-fp-primary">
                              {s.shipmentNo}
                              {s.invoiceNo && (
                                <span className="block text-[10px] text-fp-text-muted font-normal">
                                  Inv: {s.invoiceNo}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-fp-text-primary dark:text-white">
                              {pkgs}
                            </td>
                            <td className="py-2.5 px-3 text-fp-text-secondary dark:text-slate-300">
                              {s.fromLocation || "Pahari"}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-fp-text-primary dark:text-slate-200">
                              ₹{goodsVal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-fp-text-primary dark:text-white">
                              ₹{biltyAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`inline-flex px-2 py-0.5 text-[10px] font-bold border rounded-md ${paymentBadge.class}`}
                              >
                                {paymentBadge.label}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-medium text-fp-text-primary dark:text-slate-200">
                              <div>{s.consigneeName || "—"}</div>
                              <div className="text-[10px] text-fp-text-muted">To: {s.toLocation}</div>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => removeShipmentById(s.id)}
                                className="p-1 text-fp-text-muted hover:text-fp-error transition cursor-pointer flex items-center gap-1"
                                title="Remove Bilty from Truck"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Live Challan Meter & Financial Breakdown Footer */}
              {selectedShipmentIds.length > 0 && (
                <div className="bg-fp-background dark:bg-slate-800/80 p-4 border-t border-fp-border-light dark:border-slate-700 space-y-3">
                  {/* Physical Manifest Summary */}
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs border-b border-fp-border-light dark:border-slate-700 pb-2.5">
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="font-bold flex items-center gap-1.5 text-fp-text-primary dark:text-white">
                        <ClipboardList className="w-3.5 h-3.5 text-fp-primary" />
                        <span>Total Bilties: {selectedShipments.length}</span>
                      </span>
                      <span className="font-bold flex items-center gap-1.5 text-fp-text-primary dark:text-white">
                        <Package className="w-3.5 h-3.5 text-fp-accent" />
                        <span>Total Packages: {totalLoadedPackages}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-fp-text-secondary dark:text-slate-300 font-semibold">
                        <Scale className="w-3.5 h-3.5 text-fp-success" />
                        <span>Weight: {totalLoadedWeightKg.toLocaleString()} Kg ({(totalLoadedWeightKg / 1000).toFixed(2)} MT)</span>
                      </span>
                    </div>
                    <div className="text-[11px] text-fp-text-secondary dark:text-slate-400 font-medium">
                      Lorry Dispatch Manifest Summary
                    </div>
                  </div>

                  {/* Clarified Financial Breakdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-0.5">
                    {/* Total Freight */}
                    <div className="bg-white dark:bg-slate-900 rounded-lg p-2.5 border border-fp-border-light dark:border-slate-700 shadow-2xs">
                      <div className="text-[10px] text-fp-text-secondary font-medium flex items-center justify-between">
                        <span>Total Freight Revenue</span>
                        <span className="text-fp-primary font-bold">100%</span>
                      </div>
                      <div className="text-sm font-black font-mono text-fp-text-primary dark:text-white mt-1">
                        ₹{totalLoadedFreight.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </div>
                      <div className="text-[9px] text-fp-text-muted mt-0.5">Gross freight of all loaded bilties</div>
                    </div>

                    {/* Paid at Origin */}
                    <div className="bg-white dark:bg-slate-900 rounded-lg p-2.5 border border-fp-border-light dark:border-slate-700 shadow-2xs">
                      <div className="text-[10px] text-fp-success font-medium flex items-center justify-between">
                        <span>Paid at Origin (Prepaid)</span>
                        <span className="bg-fp-primary-soft text-fp-success px-1 py-0.2 rounded text-[9px] font-bold">Sender Paid</span>
                      </div>
                      <div className="text-sm font-black font-mono text-fp-success mt-1">
                        ₹{totalPaidFreight.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </div>
                      <div className="text-[9px] text-fp-text-muted mt-0.5">Already collected at booking counter</div>
                    </div>

                    {/* To-Pay to Collect at Destination */}
                    <div className="bg-white dark:bg-slate-900 rounded-lg p-2.5 border border-amber-200 dark:border-amber-900/40 shadow-2xs">
                      <div className="text-[10px] text-amber-700 dark:text-amber-400 font-bold flex items-center justify-between">
                        <span>To-Pay at Destination</span>
                        <span className="bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 px-1 py-0.2 rounded text-[9px] font-bold">To Collect</span>
                      </div>
                      <div className="text-sm font-black font-mono text-amber-700 dark:text-amber-400 mt-1">
                        ₹{totalToPayFreight.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </div>
                      <div className="text-[9px] text-amber-700 dark:text-amber-400/80 mt-0.5">Cash driver/branch collects from receiver</div>
                    </div>

                    {/* TBB / Credit */}
                    <div className="bg-white dark:bg-slate-900 rounded-lg p-2.5 border border-fp-border-light dark:border-slate-700 shadow-2xs">
                      <div className="text-[10px] text-fp-info font-medium flex items-center justify-between">
                        <span>TBB (To-Be-Billed)</span>
                        <span className="bg-blue-50 dark:bg-blue-950/30 text-fp-info px-1 py-0.2 rounded text-[9px] font-bold">Credit Ledger</span>
                      </div>
                      <div className="text-sm font-black font-mono text-fp-info mt-1">
                        ₹{totalTbbFreight.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </div>
                      <div className="text-[9px] text-fp-text-muted mt-0.5">Billed to monthly customer account</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Unassigned Bilties Accordion / Quick List */}
            {unselectedShipments.length > 0 && (
              <div className="p-4 bg-fp-background dark:bg-slate-800/50 border-t border-fp-border-light dark:border-slate-700">
                <div className="text-xs font-bold uppercase tracking-wider text-fp-text-secondary dark:text-slate-300 mb-2">
                  Other Unassigned Bilties Available to Load ({unselectedShipments.length}):
                </div>
                <div className="max-h-40 overflow-y-auto divide-y divide-fp-border-light dark:divide-slate-700 bg-white dark:bg-slate-900 border border-fp-border-light dark:border-slate-700 rounded-lg">
                  {unselectedShipments.map((shp) => {
                    const pkgs = shp.items?.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0) || 1;
                    return (
                      <div
                        key={shp.id}
                        onClick={() => toggleShipmentSelection(shp.id)}
                        className="p-2.5 flex items-center justify-between cursor-pointer hover:bg-fp-primary-wash dark:hover:bg-slate-800 transition"
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={false}
                            onChange={() => {}}
                            className="rounded text-fp-primary focus:ring-fp-primary"
                          />
                          <div>
                            <span className="font-mono font-bold text-xs text-fp-text-primary dark:text-white">
                              Bill #{shp.shipmentNo}
                            </span>
                            <span className="text-[11px] text-fp-text-secondary dark:text-slate-400 ml-2">
                              {shp.consignorName} → {shp.consigneeName} ({shp.toLocation})
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="font-mono font-bold text-xs text-fp-text-primary dark:text-white">
                            ₹{Number(shp.grandTotal) > 0 ? shp.grandTotal : (shp.totalFreight || 0)}
                          </span>
                          <span className="text-[10px] text-fp-text-muted ml-2">{pkgs} PKG</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Section 4: Dispatch Remarks */}
          <div>
            <label className="block text-xs font-semibold text-fp-text-primary dark:text-slate-300 mb-1">
              Dispatch Instructions / Operational Remarks
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Driver to stop at Jehanabad and Makhdumpur unloading points before reaching destination"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-fp-border dark:border-slate-700 rounded-lg text-xs font-medium text-fp-text-primary dark:text-slate-100 placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-primary/20 focus:border-fp-primary"
            />
          </div>

          {/* Standardized Footer Actions */}
          <div className="pt-4 border-t border-fp-border-light dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Generating LR Challan...</span>
                </>
              ) : (
                "Create"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
