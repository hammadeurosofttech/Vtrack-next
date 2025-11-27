"use client";
import React, { useEffect, useState, useMemo, useCallback, memo } from "react";
import { useSession } from "next-auth/react";
import { Toaster, toast } from "react-hot-toast";
import { Table, Tooltip, Tag, Pagination, Dropdown } from "antd";
import moment from "moment-timezone";
import Select from "react-select";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { TimePicker } from "antd";
import dayjs from "dayjs";
import "dayjs/locale/en-gb";
import customParseFormat from "dayjs/plugin/customParseFormat";
dayjs.extend(customParseFormat);
import dynamic from "next/dynamic";
import L from "leaflet";
import { useMap } from "react-leaflet";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEdit } from "@fortawesome/free-solid-svg-icons";
import { Modal, Backdrop, Fade, Box } from "@mui/material";
import {
  getBooking,
  GetDriverDataByClientId,
  vehicleListByClientId,
  getAllVehicleByUserId,
  updateBooking,
  getSearchAddress,
} from "@/utils/API_CALLS";
import CustomModal from "@/components/General/CustomModal";
import AddressAutocomplete from "./AddressautoComplete";
import { DeviceAttach } from "@/types/vehiclelistreports";
import { pictureVideoDataOfVehicleT } from "@/types/videoType";
import { calculateZoomCenter } from "@/utils/JourneyReplayFunctions";
import "leaflet/dist/leaflet.css";

const MapContainer = dynamic(
  () => import("react-leaflet").then((module) => module.MapContainer),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-full">
        Loading map...
      </div>
    ),
  }
);

const TileLayer = dynamic(
  () => import("react-leaflet").then((module) => module.TileLayer),
  { ssr: false }
);

const Marker = dynamic(
  () => import("react-leaflet").then((mod) => mod.Marker),
  { ssr: false }
);

const Polyline = dynamic(
  () => import("react-leaflet").then((module) => module.Polyline),
  { ssr: false }
);

const LayersControl = dynamic(
  () => import("react-leaflet").then((module) => module.LayersControl),
  { ssr: false }
);

const BaseLayer = dynamic(
  () => import("react-leaflet").then((mod) => mod.LayersControl.BaseLayer),
  { ssr: false }
);

const AdvanceSearch = () => {
  const { data: session } = useSession();
  const [bookings, setBookings] = useState<any[]>([]);
  const [filteredBookings, setFilteredBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [editModal, setEditModal] = useState(false);
  const [viewModal, setViewModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<any>(null);
  const [menuVisible, setMenuVisible] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });
  const [bookingUpdate, setBookingUpdate] = useState<any>(null);
  const [category, setCategory] = useState<string>("both");
  const [isEdit, setIsEdit] = useState(false);
  const [routeCoords, setRouteCoords] = useState<any[]>([]);
  const [distance, setDistance] = useState("");
  const [duration, setDuration] = useState("");
  const [mapcenter, setMapcenter] = useState<{
    lat: number | null;
    lng: number | null;
  }>({
    lat: 24.8999,
    lng: 67.1075,
  });
  const [zoom, setZoom] = useState(12);
  const [mapcenterToFly, setMapcenterToFly] = useState<[number, number] | null>(null);
  const [zoomToFly, setZoomToFly] = useState(10);
  const [previewAsset, setPreviewAsset] = useState<{ label: string; url: string } | null>(null);
  const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);

  // Search filters
  const [searchFilters, setSearchFilters] = useState({
    refNo: "",
    pickup: "",
    destination: "",
    vehicleId: "",
    driverId: "",
    name: "",
    contact: "",
    email: "",
    status: "",
    dateFrom: "",
    dateTo: "",
    time: "",
    bookingType: "",
    serviceType: ""
  });

  // Form data for edit
  const defaultFormData = {
    _id: "",
    id: "",
    pickup: "",
    pickupNotes: "",
    destination: "",
    destinationNotes: "",
    date: "",
    time: "",
    name: "",
    contact: "",
    email: "",
    vehicleId: null,
    driverId: null,
    description: "",
    clientId: session?.clientId,
    coordinates: [],
    journey: "oneway",
    bookingType: "local",
    multiBooking: false,
    confirmEmail: false,
    serviceType: "",
    timer: 0,
    disabledPickup: false,
    AllowImage: false,
    Allowsignature: false,
    status: "",
    refNo: "",

  };

  const [formdata, setFormData] = useState(defaultFormData);
  const [pickupPoint, setPickup] = useState<{
    address: string | null;
    lat: number | null;
    lng: number | null;
  }>({
    address: "",
    lat: null,
    lng: null,
  });
  const [destinationPoint, setDestination] = useState<{
    address: string | null;
    lat: number | null;
    lng: number | null;
  }>({
    address: "",
    lat: null,
    lng: null,
  });

  const [vehicleList, setVehicleList] = useState<DeviceAttach[]>([]);
  const [DriverData, setDriverData] = useState<pictureVideoDataOfVehicleT[]>([]);
  const [driverOptions, setDriverOptions] = useState<any[]>([]);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [addresses1, setAddresses1] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [query1, setQuery1] = useState("");

  // ============================================
  // Service Options
  // ============================================

  // FitRouteBounds component
  const FitRouteBounds = memo(() => {
    const map = useMap();
    useEffect(() => {
      if (routeCoords && routeCoords.length > 1) {
        const bounds = L.latLngBounds(routeCoords.map((p: any) => L.latLng(p[0], p[1])));
        if (bounds.isValid()) map.fitBounds(bounds, { padding: [20, 20] });
      } else if (formdata?.coordinates?.length > 1) {
        const coords = formdata.coordinates;
        const bounds = L.latLngBounds(coords.map((p: any) => L.latLng(parseFloat(p[0]), parseFloat(p[1]))));
        if (bounds.isValid()) map.fitBounds(bounds, { padding: [20, 20] });
      }
    }, [map, routeCoords, formdata?.coordinates]);
    return null;
  });
  const serviceOptions = [
    { value: "engineering", label: "Engineering", timer: 30 },
    { value: "support", label: "Support", timer: 20 },
    { value: "IT", label: "IT", timer: 40 },
    { value: "cleaning", label: "Cleaning", timer: 40 },
  ];

  // ============================================
  // Fetch Bookings
  // ============================================
  const getBookings = useCallback(() => {
    if (!session?.accessToken || !session?.clientId) return;

    setLoading(true);
    getBooking({
      token: session.accessToken,
      query: { clientId: session.clientId },
    })
      .then((resp: any) => {
        if (resp?.success) {
          const filtered = resp.data.filter(
            (booking: any) => booking.multiBooking !== true
          );
          setBookings(filtered);
          setFilteredBookings(filtered);
        } else {
          toast.error(resp.message || "Failed to fetch bookings");
        }
      })
      .catch((error) => {
        console.error("Error fetching bookings:", error);
        toast.error("Error fetching bookings");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [session?.accessToken, session?.clientId]);

  useEffect(() => {
    if (typeof window !== "undefined" && session?.accessToken && session?.clientId) {
      getBookings();
      getdriverData();
      vehicleListData();
    }
  }, [session?.accessToken, session?.clientId]);

  // ============================================
  // Fetch Vehicles
  // ============================================
  const vehicleListData = useCallback(async () => {
    if (!session?.accessToken) return;

    try {
      if (session?.userRole == "Admin" || session?.userRole == "SuperAdmin") {
        if (session.clientId) {
          const Data = await vehicleListByClientId({
            token: session.accessToken,
            clientId: session.clientId,
          });
          setVehicleList(Data.data || []);
        }
      } else {
        if (session.userId) {
          const Data = await getAllVehicleByUserId({
            token: session.accessToken,
            userId: session.userId,
          });
          setVehicleList(Data.data || []);
        }
      }
    } catch (error) {
      console.error("Error fetching vehicle list:", error);
    }
  }, [session?.accessToken, session?.clientId, session?.userId, session?.userRole]);

  // ============================================
  // Fetch Drivers
  // ============================================
  const getdriverData = useCallback(async () => {
    if (!session?.accessToken || !session?.clientId) return;

    const response = await GetDriverDataByClientId({
      token: session.accessToken,
      clientId: session.clientId,
    });
    const drivers = response
      .filter((item: any) => item.isDeleted === false)
      .sort((a: any, b: any) =>
        a.isOnline === b.isOnline ? 0 : a.isOnline ? -1 : 1
      );
    setDriverData(drivers);
    setDriverOptions(
      drivers.map((i: any) => ({
        label: `${i.driverfirstName || ""} ${i.driverMiddleName || ""} ${i.driverLastName || ""}`.trim(),
        value: i._id,
      }))
    );
  }, [session?.accessToken, session?.clientId]);

  // ============================================
  // Route Calculation
  // ============================================
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      const getroutes = async () => {
        if (typeof window !== "undefined" && pickupPoint?.lat && destinationPoint?.lat) {
          try {
            const res = await fetch(
              `/api/direction?origin=${pickupPoint?.lat},${pickupPoint?.lng}&destination=${destinationPoint?.lat},${destinationPoint?.lng}`
            );
            const { distance, duration, Polyline } = await res.json();
            const formattedDuration = duration
              .replace(/hours?/, "Hr")
              .replace(/mins?/, "m")
              .trim();

            setRouteCoords(Polyline);
            setDistance(distance);
            setDuration(formattedDuration);

            const { zoomlevel, centerLat, centerLng } = calculateZoomCenter(
              Polyline.map((i: any) => {
                return { lat: i[0], lng: i[1] };
              })
            );

            setZoomToFly(zoomlevel);
            setMapcenterToFly([centerLat, centerLng]);
          } catch (error) {
            console.error("Route calculation failed:", error);
          }
        }
      };
      getroutes();
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [pickupPoint, destinationPoint]);

  // ============================================
  // Search & Filter Functions
  // ============================================
  const handleSearch = useCallback(() => {
    let filtered = [...bookings];

    if (searchFilters.refNo) {
      filtered = filtered.filter((b) =>
        b.refNo?.toLowerCase().includes(searchFilters.refNo.toLowerCase())
      );
    }
    if (searchFilters.pickup) {
      filtered = filtered.filter((b) =>
        b.pickup?.toLowerCase().includes(searchFilters.pickup.toLowerCase())
      );
    }
    if (searchFilters.destination) {
      filtered = filtered.filter((b) =>
        b.destination?.toLowerCase().includes(searchFilters.destination.toLowerCase())
      );
    }
    if (searchFilters.vehicleId) {
      filtered = filtered.filter((b) => b.vehicleId === searchFilters.vehicleId);
    }
    if (searchFilters.driverId) {
      filtered = filtered.filter((b) => b.driverId === searchFilters.driverId);
    }
    if (searchFilters.name) {
      filtered = filtered.filter((b) =>
        b.name?.toLowerCase().includes(searchFilters.name.toLowerCase())
      );
    }
    if (searchFilters.contact) {
      filtered = filtered.filter((b) =>
        b.contact?.includes(searchFilters.contact)
      );
    }
    if (searchFilters.email) {
      filtered = filtered.filter((b) =>
        b.email?.toLowerCase().includes(searchFilters.email.toLowerCase())
      );
    }
    if (searchFilters.status) {
      filtered = filtered.filter((b) =>
        b.status?.toLowerCase() === searchFilters.status.toLowerCase()
      );
    }
    if (searchFilters.dateFrom && searchFilters.dateTo) {
      filtered = filtered.filter((b) => {
        const bookingDate = moment(b.date);
        return (
          bookingDate.isSameOrBefore(moment(searchFilters.dateFrom), "day") &&
          bookingDate.isSameOrAfter(moment(searchFilters.dateTo), "day")
        );
      });
    }
    else if (searchFilters.dateFrom) {
      filtered = filtered.filter((b) => {
        const bookingDate = moment(b.date);
        return bookingDate.isSame(moment(searchFilters.dateFrom), "day");
      });
    }
   else if (searchFilters.dateTo) {
      filtered = filtered.filter((b) => {
        const bookingDate = moment(b.date);
        return bookingDate.isSame(moment(searchFilters.dateTo), "day");
      });
    }
    if (searchFilters.bookingType) {
      filtered = filtered.filter((b) => b.bookingType === searchFilters.bookingType);
    }

    setFilteredBookings(filtered);
    setCurrentPage(1);
  }, [bookings, searchFilters]);

  const handleClearFilters = useCallback(() => {
    setSearchFilters({
      refNo: "",
      pickup: "",
      destination: "",
      vehicleId: "",
      driverId: "",
      name: "",
      contact: "",
      email: "",
      status: "",
      dateFrom: "",
      dateTo: "",
      time: "",
      bookingType: "",
    });
    setFilteredBookings(bookings);
    setCurrentPage(1);
  }, [bookings]);

  // ============================================
  // Context Menu Items
  // ============================================
  const menuItems = useMemo(() => [
    {
      key: "view",
      icon: <FontAwesomeIcon icon={faEdit} style={{ color: "blue", fontSize: "18px" }} />,
      label: (
        <span style={{ fontWeight: "bold", fontSize: "16px", color: "blue" }}>
          View
        </span>
      ),
      onClick: () => {
        if (bookingUpdate?.status?.toString()?.toLowerCase() === "complete") {
          setViewModal(true);
          setSelectedBooking(bookingUpdate);
        } else {
          setIsEdit(true);
          const bu: any = bookingUpdate;
          if (bu?.pickupPoint) setPickup(bu.pickupPoint);
          if (bu?.destinationPoint) setDestination(bu.destinationPoint);
          if (bu?.coordinates?.length) setRouteCoords(bu.coordinates);
          setFormData({
            ...defaultFormData,
            ...bu,
            date: bu.date || "",
            time: bu.time || "",
          });
          setCategory(bu.category || "both");
          setEditModal(true);
        }
        setMenuVisible(false);
      },
    },
  ], [bookingUpdate]);

  // ============================================
  // Update Booking Handler
  // ============================================
  const handleUpdateBooking = useCallback((e?: React.FormEvent) => {
    e?.preventDefault();
    if (!session?.accessToken) return;
    if(category === "pickup" || category === "both"){
        if(!formdata.pickup){
        toast.error("Pickup field is Compulsory");
        return;
        }
      }
       if(category === "destination" || category === "both"){
        if(!formdata.destination){
        toast.error("Destination field is Compulsory");
        return;
        }
      }

    updateBooking({
      token: session.accessToken,
      payload: {
        ...formdata,
        pickupPoint,
        destinationPoint,
        coordinates: routeCoords.length > 0 ? routeCoords : formdata.coordinates || [],
        status: bookings.find((i) => i._id === formdata._id)?.driverId === formdata.driverId ? formdata.status : "allocated"
      },
    }).then((resp) => {
      if (resp?.success) {
        toast.success(resp.message);
        getBookings();
        setEditModal(false);
        setFormData(defaultFormData);
        setPickup({ address: "", lat: null, lng: null });
        setDestination({ address: "", lat: null, lng: null });
        setRouteCoords([]);
        setDistance("");
        setDuration("");
        setIsEdit(false);
      } else {
        toast.error(resp.message || "Failed to update booking");
      }
    });
  }, [formdata, pickupPoint, destinationPoint, routeCoords, session?.accessToken, getBookings, bookings]);

  // ============================================
  // Input Change Handlers
  // ============================================
  const handleInputChangeDriver = useCallback((e: any) => {
    if (e?.value) {
      let vehicle: string | undefined = vehicleList.find(
        (i: DeviceAttach) => i.driverId == e.value
      )?._id;

      setFormData((prev) => ({
        ...prev,
        driverId: e.value,
        vehicleId: vehicle
          ? vehicle
          : formdata.vehicleId
            ? formdata.vehicleId
            : null
      }));
    }
  }, [vehicleList, formdata.vehicleId]);

  const handleInputChangeVehicle = useCallback((e: any) => {
    if (e?.value) {
      setFormData((prev) => ({ ...prev, vehicleId: e.value }));
    }
  }, []);

  const handleInputChangeServiceType = useCallback((e: any) => {
    if (e?.value) {
      setFormData((prev) => ({
        ...prev,
        serviceType: e.value,
        timer: serviceOptions.find((i) => i.value == e?.value)?.timer,
      }));
    }
  }, [serviceOptions]);

  const handleInputChangeConfirmEmail = useCallback((e: any) => {
    setFormData((prev) => ({ ...prev, confirmEmail: !prev.confirmEmail }));
  }, []);

  const handleInputChangesignature = useCallback((e: any) => {
    setFormData((prev) => ({ ...prev, Allowsignature: !prev.Allowsignature }));
  }, []);

  const handleInputChangeAllowImage = useCallback((e: any) => {
    setFormData((prev) => ({ ...prev, AllowImage: !prev.AllowImage }));
  }, []);

  const truncate = (str, max = 25) => {
  if (!str) return "";
  return str.length > max ? str.substring(0, max) + "..." : str;
};


  // ============================================
  // Close Menu on Click Outside
  // ============================================
  useEffect(() => {
    const handleClick = () => setMenuVisible(false);
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  // ============================================
  // Table Columns
  // ============================================
  const columns = useMemo(
    () => [
      {
        title: "REF",
        dataIndex: "refNo",
        key: "refNo",
        width: 80,
        fixed: "left" as const,
        ellipsis: {
          showTitle: false,
        },
        render: (text: string) => (
          <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
            <span className="text-sm">{text}</span>
          </Tooltip>
        ),
      },
      {
        title: "Pickup",
        dataIndex: "pickup",
        key: "pickup",
        width: 120,
        ellipsis: {
          showTitle: false,
        },
       render: (text) => {
    const short = truncate(text, 40); // limit to 20 chars 
    return (
      <Tooltip title={text}>
        <span className="text-sm">{short}</span>
      </Tooltip>
    );
  },
      },
      {
        title: "Destination",
        dataIndex: "destination",
        key: "destination",
        width: 120,
        ellipsis: {
          showTitle: false,
        },
       render: (text) => {
    const short = truncate(text, 40);
    return (
      <Tooltip title={text}>
        <span className="text-sm">{short}</span>
      </Tooltip>
    );
  },
      },
      {
        title: "Vehicle",
        dataIndex: "vehicleReg",
        key: "vehicleReg",
        width: 80,
        ellipsis: {
          showTitle: false,
        },
        render: (text: string) => (
          <Tooltip placement="topLeft" overlayClassName="cursor-default"  title={text}>
            <span className="text-sm">{text}</span>
          </Tooltip>
        ),
      },
      {
        title: "Driver",
        dataIndex: "driver",
        key: "driver",
        width: 80,
        ellipsis: {
          showTitle: false,
        },
        render: (text: string) => (
          <Tooltip placement="topLeft" overlayClassName="cursor-default"  title={text}>
            <span className="text-sm">{text}</span>
          </Tooltip>
        ),
      },
      {
        title: "Name",
        dataIndex: "name",
        key: "name",
        width: 80,
        ellipsis: {
          showTitle: false,
        },
        render: (text: string) => (
          <Tooltip placement="topLeft" overlayClassName="cursor-default"  title={text}>
            <span className="text-sm">{text}</span>
          </Tooltip>
        ),
      },
      {
        title: "Contact",
        dataIndex: "contact",
        key: "contact",
        width: 80,
        ellipsis: {
          showTitle: false,
        },
        render: (text: string) => (
          <Tooltip placement="topLeft" overlayClassName="cursor-default"  title={text}>
            <span className="text-sm">{text}</span>
          </Tooltip>
        ),
      },
      {
        title: "Email",
        dataIndex: "email",
        key: "email",
        width: 120,
        ellipsis: {
          showTitle: false,
        },
        render: (text: string) => (
          <Tooltip placement="topLeft" overlayClassName="cursor-default"  title={text}>
            <span className="text-sm">{text}</span>
          </Tooltip>
        ),
      },
      {
        title: "Date Time",
        dataIndex: "datetime",
        key: "datetime",
        width: 120,
        render: (_: any, record: any) => {
          const date = record.date || "";
          const time = record.time || "";
          return (
            <span className="text-sm">
              {date && time ? `${date} ${time}` : date || time || "N/A"}
            </span>
          );
        },
      },
      {
        title: "Status",
        dataIndex: "status",
        key: "status",
        width: 90,
        render: (status: any, record: any) => {
          let color;
          switch (status?.toLowerCase()) {
            case "allocated":
              color = "warning";
              break;
            case "start":
              color = "volcano";
              break;
            case "arrived":
              color = "cyan";
              break;
            case "intrip":
              color = "geekblue";
              break;
            case "approaching":
              color = "purple";
              break;
            case "complete":
              color = "success";
              break;
            case "pending":
              color = "processing";
              break;
            case "pendingaccept":
              color = "magenta";
              break;
            case "pendingstart":
              color = "gold";
              break;
            default:
              color = "default";
          }

          if (status?.toLowerCase() === "complete" && record.signature) {
            return (
              <Tooltip
                placement="topLeft"
                overlayClassName="cursor-default" 
                title={
                  <div className="flex flex-col items-center">
                    <span>{status}</span>
                    <Image
                      src={record.signature}
                      alt="signature"
                      className="mt-2 rounded-md"
                      width={120}
                      height={60}
                    />
                  </div>
                }
              >
                <Tag color={color}>{status?.toUpperCase() || "N/A"}</Tag>
              </Tooltip>
            );
          }

          return <Tag color={color}>{status?.toUpperCase() || "N/A"}</Tag>;
        },
      },
    ],
    []
  );

  // ============================================
  // Pagination
  // ============================================
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    const end = start + pageSize;
    return filteredBookings.slice(start, end);
  }, [filteredBookings, currentPage, pageSize]);

  const vehicleOptions = useMemo(
    () =>
      vehicleList?.map((item: any) => ({
        value: item._id,
        label: item.vehicleReg,
      })) || [],
    [vehicleList]
  );

  const statusOptions = [
    { value: "pending", label: "Pending" },
    { value: "allocated", label: "Allocated" },
    { value: "start", label: "Start" },
    { value: "arrived", label: "Arrived" },
    { value: "inTrip", label: "In Trip" },
    { value: "approaching", label: "Approaching" },
    { value: "complete", label: "Complete" },
    { value: "cancelled", label: "Cancelled" },
  ];

    

  const bookingTypeOptions = [
    { label: "Local", value: "local" },
    { label: "Outstation", value: "outstation" },
  ];

  // ============================================
  // Address Search for Edit Modal
  // ============================================
  const handleAddressSearch = useCallback(
    async (searchTerm: string, type: "pickup" | "destination") => {
      if (!searchTerm || searchTerm.length < 3) {
        if (type === "pickup") setAddresses([]);
        else setAddresses1([]);
        return;
      }

      try {
        const response = await getSearchAddress({
          query: searchTerm,
          country: session?.country || "",
        });
        if (type === "pickup") {
          setAddresses(response || []);
          setQuery(searchTerm);
        } else {
          setAddresses1(response || []);
          setQuery1(searchTerm);
        }
      } catch (error) {
        console.error("Error fetching address:", error);
      }
    },
    [session?.country]
  );

  const pickupAddressOptions = useMemo(
    () =>
      query !== ""
        ? [
            { label: query },
            ...addresses?.map((item: any) => ({
              value: JSON.stringify(item),
              label: item.display_name,
            })),
          ]
        : formdata.pickup !== ""
        ? [{ label: formdata.pickup }]
        : [],
    [query, addresses, formdata.pickup]
  );

  const destinationAddressOptions = useMemo(
    () =>
      query1 !== ""
        ? [
            { label: query1 },
            ...addresses1?.map((item: any) => ({
              value: JSON.stringify(item),
              label: item.display_name,
            })),
          ]
        : formdata.destination !== ""
        ? [{ label: formdata.destination }]
        : [],
    [query1, addresses1, formdata.destination]
  );

  return (
    <div className=" w-full flex flex-col overflow-hidden">
      <div className="px-4 pb-4 flex flex-col h-full w-full overflow-hidden">
        <Toaster />
        <h1 className="text-xl font-bold mb-2 font-popins flex-shrink-0">Advanced Booking Search</h1>

        {/* Upper Section - Search Fields */}
        <div className="bg-white p-3 rounded-lg  mb-3 shadow-[0_0_5px_0_rgba(0,0,0,0.3)] flex-shrink-0 w-full overflow-x-hidden">
          <div className="grid grid-cols-5 gap-2 mb-3 w-full">
          {/* Ref No */}
          <div>
            <label className="block text-sm font-medium font-popins text-gray-700 mb-1">
              Ref No
            </label>
            <input
              type="text"
              placeholder="Ref No"
              className="w-full border rounded-md text-sm px-2 h-[38px] border-black"
              value={searchFilters.refNo}
              onChange={(e) =>
                setSearchFilters((prev) => ({ ...prev, refNo: e.target.value }))
              }
            />
          </div>

        

          {/* Vehicle */}
          <div>
            <label className="block text-sm font-medium font-popins text-gray-700 mb-1">
              Vehicle
            </label>
            <Select
              value={
                vehicleOptions.find((v) => v.value === searchFilters.vehicleId) ||
                null
              }
              onChange={(e) =>
                setSearchFilters((prev) => ({
                  ...prev,
                  vehicleId: e?.value || "",
                }))
              }
              options={vehicleOptions}
              placeholder="Select Vehicle"
              isClearable
              className="text-sm"
                 styles={{
                                        control: (provided) => ({
                                          ...provided,
                                          minHeight: "36px",
                                           borderColor: "#000000ff"
                                        }),
                                        option: (provided, state) => ({
                                          ...provided,
                                          backgroundColor: state.isSelected
                                            ? "#00B56C"
                                            : state.isFocused
                                              ? "#e1f0e3"
                                              : "transparent",
                                          color: state.isSelected ? "white" : "black",
                                          fontSize: "14px",
                                        }),
                                        menuList: (provided) => ({
                                          ...provided,
                                          maxHeight: vehicleOptions.length > 5 ? "149px" : "auto",
                                          overflowY: vehicleOptions.length > 5 ? "auto" : "visible",
                                        }),
                                      }}
            />
          </div>

          {/* Driver */}
          <div>
            <label className="block text-sm font-medium font-popins text-gray-700 mb-1">
              Driver
            </label>
            <Select
              value={
                driverOptions.find((d) => d.value === searchFilters.driverId) ||
                null
              }
              onChange={(e) =>
                setSearchFilters((prev) => ({
                  ...prev,
                  driverId: e?.value || "",
                }))
              }
              options={driverOptions}
              placeholder="Select Driver"
              isClearable
              className="text-sm"
               styles={{
                                        control: (provided) => ({
                                          ...provided,
                                          minHeight: "36px",
                                           borderColor: "#000000ff"
                                        }),
                                        option: (provided, state) => ({
                                          ...provided,
                                          backgroundColor: state.isSelected
                                            ? "#00B56C"
                                            : state.isFocused
                                              ? "#e1f0e3"
                                              : "transparent",
                                          color: state.isSelected ? "white" : "black",
                                          fontSize: "14px",
                                        }),
                                        menuList: (provided) => ({
                                          ...provided,
                                          maxHeight: driverOptions.length > 5 ? "149px" : "auto",
                                          overflowY: driverOptions.length > 5 ? "auto" : "visible",
                                        }),
                                      }}
            />
          </div>

           {/* Booking Type */}
          <div>
            <label className="block text-sm font-medium font-popins text-gray-700 mb-1">
              Booking Type
            </label>
            <Select
              value={
                bookingTypeOptions.find(
                  (b) => b.value === searchFilters.bookingType
                ) || null
              }
              onChange={(e) =>
                setSearchFilters((prev) => ({
                  ...prev,
                  bookingType: e?.value || "",
                }))
              }
              options={bookingTypeOptions}
              placeholder="Select Type"
              isClearable
              className="text-sm"
             styles={{
                                        control: (provided) => ({
                                          ...provided,
                                          minHeight: "36px",
                                           borderColor: "#000000ff"
                                        }),
                                        option: (provided, state) => ({
                                          ...provided,
                                          backgroundColor: state.isSelected
                                            ? "#00B56C"
                                            : state.isFocused
                                              ? "#e1f0e3"
                                              : "transparent",
                                          color: state.isSelected ? "white" : "black",
                                          fontSize: "14px",
                                        }),
                                        menuList: (provided) => ({
                                          ...provided,
                                          maxHeight: bookingTypeOptions.length > 5 ? "100px" : "auto",
                                          overflowY: bookingTypeOptions.length > 5 ? "auto" : "visible",
                                        }),
                                      }}
            />
          </div>

          
          {/* Status */}
          <div>
            <label className="block text-sm font-medium font-popins text-gray-700 mb-1">
              Status
            </label>
            <Select
              value={
                statusOptions.find(
                  (s) => s.value === searchFilters.status
                ) || null
              }
              onChange={(e) =>
                setSearchFilters((prev) => ({
                  ...prev,
                  status: e?.value || "",
                }))
              }
              options={statusOptions}
              placeholder="Select Status"
              isClearable
              className="text-sm"
                  styles={{
                                        control: (provided) => ({
                                          ...provided,
                                          minHeight: "36px",
                                           borderColor: "#000000ff"
                                        }),
                                        option: (provided, state) => ({
                                          ...provided,
                                          backgroundColor: state.isSelected
                                            ? "#00B56C"
                                            : state.isFocused
                                              ? "#e1f0e3"
                                              : "transparent",
                                          color: state.isSelected ? "white" : "black",
                                          fontSize: "14px",
                                        }),
                                        menuList: (provided) => ({
                                          ...provided,
                                          maxHeight: statusOptions.length > 5 ? "149px" : "auto",
                                          overflowY: statusOptions.length > 5 ? "auto" : "visible",
                                        }),
                                      }}
            />
          </div>

            {/* Pickup */}
          <div>
            <label className="block text-sm font-medium font-popins text-gray-700 mb-1">
              Pickup Point
            </label>
            <input
              type="text"
              placeholder="Pickup Point"
              className="w-full border rounded-md text-sm px-2 h-[38px] border-black"
              value={searchFilters.pickup}
              onChange={(e) =>
                setSearchFilters((prev) => ({ ...prev, pickup: e.target.value }))
              }
            />
          </div>

        

          {/* Name */}
          <div>
            <label className="block text-sm font-medium font-popins text-gray-700 mb-1">
              Name
            </label>
            <input
              type="text"
              placeholder="Customer Name"
              className="w-full border rounded-md text-sm px-2 h-[38px] border-black"
              value={searchFilters.name}
              onChange={(e) =>
                setSearchFilters((prev) => ({ ...prev, name: e.target.value }))
              }
            />
          </div>

          {/* Contact */}
          <div>
            <label className="block text-sm font-medium font-popins text-gray-700 mb-1">
              Contact
            </label>
            <input
              type="text"
              placeholder="Contact"
              className="w-full border rounded-md text-sm px-2 font-popins h-[38px] border-black"
              value={searchFilters.contact}
              onChange={(e) =>
                setSearchFilters((prev) => ({
                  ...prev,
                  contact: e.target.value,
                }))
              }
            />
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium font-popins text-gray-700 mb-1">
              Email
            </label>
            <input
              type="email"
              placeholder="Email"
              className="w-full border rounded-md text-sm font-popins p-2 h-[38px] border-black "
              value={searchFilters.email}
              onChange={(e) =>
                setSearchFilters((prev) => ({
                  ...prev,
                  email: e.target.value,
                }))
              }
            />
          </div>

           {/* Pick Serive Type */}
                                  <div >
                                    <label className="block text-sm font-medium font-popins text-gray-700 mb-1">
                                      Service Type
                                    </label>
                                    <Select
                                      
                                       onChange={(e) =>
                setSearchFilters((prev) => ({
                  ...prev,
                  serviceType: e?.value || "",
                }))
              }

                                      options={serviceOptions}
                                      value={
                                        serviceOptions.find(
                                          (i) => i.value === formdata.serviceType
                                        ) || null
                                      }
                                      placeholder="Select Service Type"
                                      isClearable
                                      isSearchable
                                     
                                      noOptionsMessage={() => "No options available"}
                                      className="text-sm"
                                      styles={{
                                        control: (provided) => ({
                                          ...provided,
                                          minHeight: "36px",
                                           borderColor: "#000000ff"
                                        }),
                                        option: (provided, state) => ({
                                          ...provided,
                                          backgroundColor: state.isSelected
                                            ? "#00B56C"
                                            : state.isFocused
                                              ? "#e1f0e3"
                                              : "transparent",
                                          color: state.isSelected ? "white" : "black",
                                          fontSize: "14px",
                                        }),
                                        menuList: (provided) => ({
                                          ...provided,
                                          maxHeight: serviceOptions.length > 3 ? "80px" : "auto",
                                          overflowY: serviceOptions.length > 3 ? "auto" : "visible",
                                        }),
                                      }}
                                    />
                                  </div>


         

            {/* Destination */}
          <div>
            <label className="block text-sm font-medium font-popins text-gray-700 mb-1">
              Destination
            </label>
            <input
              type="text"
              placeholder="Destination"
              className="w-full border rounded-md text-sm font-popins  px-2 h-[38px] border-black"
              value={searchFilters.destination}
              onChange={(e) =>
                setSearchFilters((prev) => ({
                  ...prev,
                  destination: e.target.value,
                }))
              }
            />
          </div>

          {/* Date To */}
        <div>
  <label className="block text-sm font-medium font-popins text-gray-700 mb-1">
    Date To 
  </label>
  <DatePicker
    selected={
      searchFilters.dateTo ? new Date(searchFilters.dateTo) : null
    }
    onChange={(date) => {
      if (date) {
        const formattedDate = moment(date).tz(session?.timezone || 'UTC').format('YYYY-MM-DD');
        setSearchFilters((prev) => ({
          ...prev,
          dateTo: formattedDate,
        }));
      } else {
        setSearchFilters((prev) => ({
          ...prev,
          dateTo: "",
        }));
      }
    }}
    dateFormat="yyyy-MM-dd"
    placeholderText="Select date"
    className="w-[350px] border rounded-md text-sm px-2 h-[38px] border-black"
  />
</div>

           {/* Date From */}
          <div>
  <label className="block text-sm font-medium font-popins text-gray-700 mb-1">
    Date From
  </label>
  <DatePicker
    selected={
      searchFilters.dateFrom ? new Date(searchFilters.dateFrom) : null
    }
    onChange={(date) => {
      if (date) {
        const formattedDate = moment(date).tz(session?.timezone || 'UTC').format('YYYY-MM-DD');
        setSearchFilters((prev) => ({
          ...prev,
          dateFrom: formattedDate,
        }));
      } else {
        setSearchFilters((prev) => ({
          ...prev,
          dateFrom: "",
        }));
      }
    }}
    dateFormat="yyyy-MM-dd"
    placeholderText="Select date"
    className="w-[350px] border rounded-md text-sm px-2 h-[38px] border-black"
  />
</div>

         
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 mt-2">
          <button
            onClick={handleSearch}
            className="px-4 py-1.5 text-sm  font-popins text-white rounded-md hover:bg-[#028B4A] transition-colors bg-[#00B56C] shadow-[0_0_5px_0_rgba(0,0,0,0.3)]"
          >
            Search Booking
          </button>
          <button
            onClick={handleClearFilters}
            className="px-4 py-1.5 text-sm bg-gray-500 font-popins text-white rounded-md hover:bg-gray-600 transition-colors shadow-[0_0_5px_0_rgba(0,0,0,0.3)]"
          >
            Clear Filter
          </button>
        </div>
      </div>

        {/* Lower Section - Table */}
        <div className="bg-white p-3 rounded-lg shadow-[0_0_5px_0_rgba(0,0,0,0.3)] flex-1 flex flex-col overflow-hidden  w-full">
          <div className="flex-1 overflow-hidden min-h-[346px] w-full">
            <div className="h-full overflow-auto">
              <Table
                columns={columns}
                dataSource={paginatedData}
                rowKey="_id"
                 className="antd-responsive-table font-popins custom-table-advsearch cursor-default"
                size="small"
                bordered
                loading={loading}
                pagination={false}
                scroll={{ x: "max-content" }}
                onRow={(record) => ({
                      
                  onContextMenu: (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setBookingUpdate(record);
                    setCategory(record.category || "both");
                    setMenuPosition({ x: event.clientX, y: event.clientY });
                    setMenuVisible(true);
                  },
                })}
                rowClassName={(_, index) =>
    `${
      "bg-white"
    } hover:bg-[oklch(96.2%_0.044_156.743)] transition-colors duration-200`
  }
              />
            </div>
          </div>
          {menuVisible && (
            <Dropdown menu={{ items: menuItems }} open trigger={[]}>
              <div
                style={{
                  position: "fixed",
                  left: menuPosition.x,
                  top: menuPosition.y,
                  background: "transparent",
                  width: "1px",
                  height: "1px",
                }}
              />
            </Dropdown>
          )}
          {/* Custom Pagination */}
          <div className="flex justify-between items-center mt-2 flex-shrink-0 pt-2 border-t">
            <div className="text-sm text-gray-600">
              Showing {(currentPage - 1) * pageSize + 1} to{" "}
              {Math.min(currentPage * pageSize, filteredBookings.length)} of{" "}
              {filteredBookings.length} entries
            </div>
            <Pagination
              current={currentPage}
              pageSize={pageSize}
              total={filteredBookings.length}
              onChange={(page) => {
                setCurrentPage(page);
              }}
              showSizeChanger={false}
              showQuickJumper={false}
              size="small"
              showTotal={(total, range) =>
                `${range[0]}-${range[1]} of ${total}`
              }
            />
          </div>
        </div>
      </div>

      {/* ============================================
          Edit Modal Section
          ============================================ */}
      {editModal && (
        <CustomModal
          title="Edit Booking Details"
          color="bg-green"
          onClose={() => {
            setEditModal(false);
            setFormData(defaultFormData);
            setIsEdit(false);
            setPickup({ address: "", lat: null, lng: null });
            setDestination({ address: "", lat: null, lng: null });
            setRouteCoords([]);
            setDistance("");
            setDuration("");
          }}
          width="w-[80rem]"
          height="max-h-[43rem] min-h-[43rem]"
        >
          <form onSubmit={handleUpdateBooking}>
            <div className="flex">
              <div className="w-full px-4 pb-0 w-[70rem] max-h-[70vh] min-h-[70vh]">
                {formdata?.refNo && (
                  <label className="block text-xs mb-2 inline-flex items-center rounded-md p-1 border border-[#00B56C] border-opacity-20 text-[#00B56C] text-xs font-semibold bg-[#00B56C] bg-opacity-10">
                    {formdata?.refNo}
                  </label>
                )}

                {/* Date/Time/Booking Type/Category Row */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end mb-4">
                  <div className="col-span-1 w-full">
                    <label className="block text-sm font-medium mb-1 text-gray-700">
                      Pickup Date
                    </label>
                    <DatePicker
                      selected={formdata?.date ? new Date(formdata?.date) : null}
                      onChange={(date) =>
                        setFormData((prev) => ({
                          ...prev,
                          date: date ? moment(date).tz(session?.timezone || 'UTC').format('YYYY-MM-DD') : "",
                        }))
                      }
                      dateFormat="yyyy-MM-dd"
                      minDate={new Date()}
                      placeholderText="Select pickup date"
                      className="w-[100%] border rounded-md text-sm px-3 h-9 bg-white text-gray-700 border-black"
                      popperPlacement="bottom"
                    />
                  </div>

                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pickup Time
                    </label>
                    <TimePicker
                      format="HH:mm"
                      value={formdata?.time ? dayjs(formdata?.time, "HH:mm") : null}
                      onChange={(time, timeString) => {
                        setFormData((prev) => ({
                          ...prev,
                          time: timeString,
                        }));
                      }}
                      minuteStep={1}
                      className="w-full rounded-md shadow-sm"
                      placeholder="Select time"
                      style={{
                        height: "35px",
                        border: "1px solid black",
                        borderRadius: "6px",
                        width: "100%",
                      }}
                    />
                  </div>

                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Booking Type
                    </label>
                    <Select
                      onChange={(e) =>
                        e &&
                        setFormData((prev) => ({
                          ...prev,
                          bookingType: e.value,
                        }))
                      }
                      value={
                        bookingTypeOptions.find(
                          (option) => option.value === formdata?.bookingType
                        ) || null
                      }
                      options={bookingTypeOptions}
                      placeholder="Select"
                      className="text-sm"
                      styles={{
                        control: (provided) => ({
                          ...provided,
                          minHeight: "36px",
                          height: "36px",
                          fontSize: "14px",
                          borderColor: "#000000ff"
                        }),
                      }}
                    />
                  </div>

                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Category
                    </label>
                    <Select
                      onChange={(e) => setCategory(e?.value || null)}
                      value={
                        category ? { value: category, label: category.charAt(0).toUpperCase() + category.slice(1) } : null
                      }
                      options={[
                        { value: "both", label: "Both" },
                        { value: "pickup", label: "Pickup Only" },
                        { value: "destination", label: "Destination Only" },
                      ]}
                      placeholder="Select Category"
                      className="text-sm"
                      styles={{
                        control: (provided) => ({
                          ...provided,
                          minHeight: "36px",
                          height: "36px",
                          fontSize: "14px",
                          borderColor: "#000000ff"
                        }),
                      }}
                    />
                  </div>
                </div>

                {/* Pickup/Destination Row */}
                <div className="grid grid-cols-1 md:grid-cols-10 gap-3 mb-4">
                  {(category === "pickup" || category === "both") && (
                    <>
                      <div className="col-span-6">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Pickup Point
                        </label>
                        <AddressAutocomplete
                          region={session?.timezone}
                          onSelect={(e: any) => {
                            setFormData((prev) => ({
                              ...prev,
                              pickup: e.address,
                            }));
                            setPickup(e);
                          }}
                          value={formdata.pickup}
                          onChange={(val) => {
                            setFormData((prev) => ({ ...prev, pickup: val }));
                            handleAddressSearch(val, "pickup");
                          }}
                          options={pickupAddressOptions}
                        />
                      </div>
                      <div className="col-span-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Pickup Notes
                        </label>
                        <input
                          type="text"
                          placeholder="Notes"
                          className="form-input w-full border rounded p-2 text-sm"
                          value={formdata?.pickupNotes}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              pickupNotes: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-10 gap-3 mb-4">
                  {(category === "destination" || category === "both") && (
                    <>
                      <div className="col-span-6">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Destination
                        </label>
                        <AddressAutocomplete
                          region={session?.timezone}
                          onSelect={(e: any) => {
                            setFormData((prev) => ({
                              ...prev,
                              destination: e.address,
                            }));
                            setDestination(e);
                          }}
                          value={formdata.destination}
                          onChange={(val) => {
                            setFormData((prev) => ({ ...prev, destination: val }));
                            handleAddressSearch(val, "destination");
                          }}
                          options={destinationAddressOptions}
                        />
                      </div>
                      <div className="col-span-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Destination Notes
                        </label>
                        <input
                          type="text"
                          placeholder="Notes"
                          className="form-input w-full border rounded p-2 text-sm"
                          value={formdata?.destinationNotes}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              destinationNotes: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* Driver/Name/Contact/Email Row */}
                <div className="grid grid-cols-1 md:grid-cols-10 gap-3 mb-4">
                  <div className="col-span-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Driver
                    </label>
                    <Select
                      onChange={handleInputChangeDriver}
                      options={driverOptions}
                      value={
                        driverOptions.find(
                          (i) => i.value === formdata?.driverId
                        ) || null
                      }
                      placeholder="Select driver"
                      isClearable
                      isSearchable
                      className="text-sm"
                      styles={{
                        control: (provided) => ({
                          ...provided,
                          minHeight: "36px",
                          borderColor: "#000000ff"
                        }),
                      }}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Name
                    </label>
                    <input
                      type="text"
                      placeholder="Full name"
                      className="form-input w-full border rounded p-2 text-sm"
                      value={formdata?.name}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Mobile
                    </label>
                    <input
                      type="text"
                      placeholder="Mobile"
                      className="form-input w-full border rounded p-2 text-sm"
                      value={formdata?.contact}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          contact: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      placeholder="Email"
                      className="form-input w-full border rounded p-2 text-sm"
                      value={formdata?.email}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          email: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-10 gap-3 mb-4">
                  <div className="col-span-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Vehicle
                    </label>
                    <Select
                      onChange={handleInputChangeVehicle}
                      options={vehicleOptions}
                      value={
                        vehicleList.find(
                          (i) => i._id === formdata?.vehicleId
                        )
                          ? {
                              value: formdata?.vehicleId,
                              label: vehicleList.find(
                                (i) => i._id === formdata?.vehicleId
                              )?.vehicleReg,
                            }
                          : null
                      }
                      placeholder="Select vehicle"
                      isClearable
                      isSearchable
                      className="text-sm"
                      styles={{
                        control: (provided) => ({
                          ...provided,
                          minHeight: "36px",
                          borderColor: "#000000ff"
                        }),
                      }}
                    />
                  </div>

                  <div className="col-span-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Service Type
                    </label>
                    <Select
                      onChange={handleInputChangeServiceType}
                      options={serviceOptions}
                      value={
                        serviceOptions.find(
                          (i) => i.value === formdata?.serviceType
                        ) || null
                      }
                      placeholder="Select Service Type"
                      isClearable
                      isSearchable
                      className="text-sm"
                      styles={{
                        control: (provided) => ({
                          ...provided,
                          minHeight: "36px",
                          borderColor: "#000000ff"
                        }),
                      }}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Timer (minutes)
                    </label>
                    <input
                      type="number"
                      placeholder="Enter Timer"
                      className="form-input w-full border rounded p-2 text-sm"
                      value={formdata?.timer}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          timer: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-10 gap-3 ">
                  <div className="mb-4 col-span-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Special Requirements
                    </label>
                    <textarea
                      placeholder="Add Special Requirement"
                      className="form-textarea w-full border rounded p-2 text-sm"
                      rows={3}
                      value={formdata?.description}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          description: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center col-span-5">
                    <label className="inline-flex items-center">
                      <input
                        type="checkbox"
                        className="form-checkbox h-4 w-4 text-green-600"
                        checked={formdata?.confirmEmail === true}
                        onChange={handleInputChangeConfirmEmail}
                        style={{ accentColor: "green" }}
                      />
                      <span className="ml-2 text-sm font-medium text-gray-700">
                        Send confirmation email
                      </span>
                    </label>
                    <label className="inline-flex ml-2 items-center">
                      <input
                        type="checkbox"
                        className="form-checkbox h-4 w-4 text-green-600"
                        checked={formdata?.Allowsignature === true}
                        onChange={handleInputChangesignature}
                        style={{ accentColor: "green" }}
                      />
                      <span className="ml-2 text-sm font-medium text-gray-700">
                        Signature
                      </span>
                    </label>
                    <label className="inline-flex items-center">
                      <input
                        type="checkbox"
                        className="form-checkbox h-4 w-4 ml-4 text-green-600"
                        checked={formdata?.AllowImage === true}
                        onChange={handleInputChangeAllowImage}
                        style={{ accentColor: "green" }}
                      />
                      <span className="ml-2 text-sm font-medium text-gray-700">
                        Upload Image
                      </span>
                    </label>
                  </div>

                </div>
                  <div className="flex justify-end col-span-1">
 <div className=" col-span-1">
                  <button
                    type="submit"
                    className="bg-[#00B56C] text-white hover:bg-[#028B4A] h-[44px] w-full text-sm  px-4 py-2  rounded-lg ml-2 shadow-[0_0_5px_0_rgba(0,0,0,0.3)]"
                  >
                    Update
                  </button>
                </div> 
               </div>
</div>
                {/* Map Section */}
                  <div className="mb-4 w-[30rem] h-[37rem]" style={{ position: "relative" }}>
                    {typeof window !== "undefined" && mapcenter?.lat !== null && (
                      <div className="relative bg-white border rounded-md border-black w-full max-h-[37rem] min-h-[37rem] h-[37rem]">
                        <MapContainer
                          center={mapcenterToFly || [mapcenter.lat || 24.8999, mapcenter.lng || 67.1075]}
                          zoom={zoomToFly || zoom || 12}
                         style={{ height: "37rem", width: "100%" }}
                        >
                          {session?.livemapType === "Google" && (
                            <LayersControl position="bottomright">
                              <BaseLayer checked name="Google Map">
                                <TileLayer
                                  url={`https://{s}.googleapis.com/maps/vt?lyrs=m&x={x}&y={y}&z={z}&key=AIzaSyBy7miP3sEBauim4z2eh5ufzcC8YItPyBo`}
                                  subdomains={["mt0", "mt1", "mt2", "mt3"]}
                                  attribution="Google Maps"
                                />
                              </BaseLayer>
                              <BaseLayer name="Google Maps Street View">
                                <TileLayer
                                  url={`https://{s}.googleapis.com/maps/vt?lyrs=s&x={x}&y={y}&z={z}&key=AIzaSyBy7miP3sEBauim4z2eh5ufzcC8YItPyBo`}
                                  subdomains={["mt0", "mt1", "mt2", "mt3"]}
                                  attribution="Street View"
                                />
                              </BaseLayer>
                            </LayersControl>
                          )}

                          {session?.livemapType !== "Google" && (
                            <TileLayer
                              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                            />
                          )}

                          <FitRouteBounds />

                          {(routeCoords?.length > 0 || formdata?.coordinates?.length > 0) && (
                            <>
                              <Marker
                                position={
                                  pickupPoint?.lat
                                    ? [pickupPoint.lat, pickupPoint.lng]
                                    : [
                                        parseFloat((formdata as any).coordinates[0][0]),
                                        parseFloat((formdata as any).coordinates[0][1]),
                                      ]
                                }
                                icon={
                                  new L.Icon({
                                    iconUrl: "https://img.icons8.com/fluent/48/000000/marker-a.png",
                                    iconAnchor: [22, 47],
                                    popupAnchor: [1, -34],
                                  })
                                }
                              />
                              <Marker
                                position={
                                  destinationPoint?.lat
                                    ? [destinationPoint.lat, destinationPoint.lng]
                                    : [
                                        parseFloat(
                                          (formdata as any).coordinates[(formdata as any).coordinates.length - 1][0]
                                        ),
                                        parseFloat(
                                          (formdata as any).coordinates[(formdata as any).coordinates.length - 1][1]
                                        ),
                                      ]
                                }
                                icon={
                                  new L.Icon({
                                    iconUrl: "https://img.icons8.com/fluent/48/000000/marker-b.png",
                                    iconAnchor: [22, 47],
                                    popupAnchor: [1, -34],
                                  })
                                }
                              />
                              <Polyline
                                pathOptions={{ color: "red", weight: 6 }}
                                positions={
                                  routeCoords?.length > 0
                                    ? routeCoords
                                    : (formdata as any).coordinates.map(([lat, lng]: any) => [
                                        parseFloat(lat),
                                        parseFloat(lng),
                                      ])
                                }
                              />
                            </>
                          )}
                        </MapContainer>
                        {(distance || duration) && (
                          <div className="absolute top-4 left-4 bg-white shadow-lg rounded-md px-1 pt-1 z-[1000] ml-8">
                            {distance && (
                              <p className="text-xs font-semibold text-black">
                                Distance: {distance}
                              </p>
                            )}
                            {duration && (
                              <span className="text-xs font-semibold text-black">
                                Duration: {duration}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
            </div>
          </form>
        </CustomModal>
      )}

      {/* ============================================
          View Modal Section
          ============================================ */}
      {viewModal && selectedBooking && (
        <CustomModal
          title="View Booking Details"
          color="bg-green"
          onClose={() => {
            setViewModal(false);
            setSelectedBooking(null);
            setBookingUpdate(null);
          }}
          width="w-[100rem]"
          height="max-h-[46rem] min-h-[46rem]"
        >
          <div className="max-h-[70vh] overflow-y-auto">
            <div className="flex">
              <div className="w-full pr-4 pb-0 w-[70rem]">
                {selectedBooking?.refNo && (
                  <label className="block text-xs mb-2 inline-flex items-center rounded-md p-1 border border-[#00B56C] border-opacity-20 text-[#00B56C] text-xs font-semibold bg-[#00B56C] bg-opacity-10">
                    {selectedBooking?.refNo}
                  </label>
                )}

                {/* First Row - Date/Time/Booking Type */}
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end mb-4">
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pickup Date
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.date || "N/A"}
                    </div>
                  </div>

                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pickup Time
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.time || "N/A"}
                    </div>
                  </div>

                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Booking Type
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.bookingType || "N/A"}
                    </div>
                  </div>

                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Category
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.category || "N/A"}
                    </div>
                  </div>

                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.status || "N/A"}
                    </div>
                  </div>
                </div>

                {/* Second Row - Pickup/Destination */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pickup Point
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.pickup || "N/A"}
                    </div>
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pickup Notes
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.pickupNotes || "N/A"}
                    </div>
                  </div>
                </div>

                {/* Third Row - Destination/Destination Notes */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Destination
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.destination || "N/A"}
                    </div>
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Destination Notes
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.destinationNotes || "N/A"}
                    </div>
                  </div>
                </div>

                {/* Fourth Row - Name/Contact/Email */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Name
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.name || "N/A"}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Mobile
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.contact || "N/A"}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Email
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.email || "N/A"}
                    </div>
                  </div>
                </div>

                {/* Fifth Row - Vehicle/Driver */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Driver
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.driver || "N/A"}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Vehicle
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.vehicleReg || "N/A"}
                    </div>
                  </div>
                </div>

                {/* Sixth Row - Special Request */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Special Requirements
                  </label>
                  <div className="form-textarea w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none" style={{ minHeight: '80px' }}>
                    {selectedBooking?.description || "N/A"}
                  </div>
                </div>

                {/* Seventh Row - Service Type and other fields */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Service Type
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.serviceType || "N/A"}
                    </div>
                  </div>
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Timer (minutes)
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.timer || "N/A"}
                    </div>
                  </div>

                  <div className="flex items-center col-span-2">
                    <label className="inline-flex items-center">
                      <input
                        type="checkbox"
                        className="form-checkbox h-4 w-4 text-green-600"
                        checked={selectedBooking?.confirmEmail === true}
                        disabled
                        style={{ accentColor: "green" }}
                      />
                      <span className="ml-2 text-sm font-medium text-gray-700">
                        Send confirmation email
                      </span>
                    </label>
                    <label className="inline-flex ml-2 items-center">
                      <input
                        type="checkbox"
                        className="form-checkbox h-4 w-4 text-green-600"
                        checked={selectedBooking?.Allowsignature === true}
                        disabled
                        style={{ accentColor: "green" }}
                      />
                      <span className="ml-2 text-sm font-medium text-gray-700">
                        Signature
                      </span>
                    </label>
                    <label className="inline-flex items-center">
                      <input
                        type="checkbox"
                        className="form-checkbox h-4 w-4 ml-4 text-green-600"
                        checked={selectedBooking?.AllowImage === true}
                        disabled
                        style={{ accentColor: "green" }}
                      />
                      <span className="ml-2 text-sm font-medium text-gray-700">
                        Upload Image
                      </span>
                    </label>
                  </div>
                </div>

                {/* Image and Signature Section - Only show if status is Complete */}
                {selectedBooking?.status?.toLowerCase() === "complete" && (
                  <>
                    {/* Attachment preview modal */}
                    <Modal
                      open={isAssetModalOpen && !!previewAsset}
                      onClose={() => {
                        setIsAssetModalOpen(false);
                        setPreviewAsset(null);
                      }}
                      keepMounted
                      closeAfterTransition
                      disableAutoFocus
                      disableEnforceFocus
                      style={{ zIndex: 13000 }}
                      slots={{ backdrop: Backdrop }}
                      slotProps={{ backdrop: { timeout: 200, sx: { backgroundColor: "rgba(0,0,0,0.75)", zIndex: 12999 } } }}
                    >
                      <Fade in={isAssetModalOpen && !!previewAsset}>
                        <Box
                          sx={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: "translate(-50%, -50%)",
                            zIndex: 13001,
                          }}
                        >
                          <Box
                            sx={{
                              position: "relative",
                              display: "inline-block",
                              bgcolor: "black",
                              boxShadow: "0 20px 45px rgba(0,0,0,0.35)",
                              overflow: "visible",
                            }}
                          >
                            <a
                              onClick={() => {
                                setIsAssetModalOpen(false);
                                setPreviewAsset(null);
                              }}
                              style={{
                                position: "absolute",
                                top: -12,
                                right: -12,
                                fontWeight: "bold",
                                fontSize: "16px",
                                width: "30px",
                                height: "30px",
                                backgroundColor: "red",
                                color: "white",
                                cursor: "pointer",
                                padding: "2px",
                                borderRadius: "50%",
                                textAlign: "center",
                                zIndex: 1302,
                              }}
                            >
                              X
                            </a>
                            {previewAsset?.url && (
                              <img
                                src={previewAsset.url}
                                alt={previewAsset.label}
                                style={{ maxWidth: "90vw", maxHeight: "90vh", display: "block" }}
                              />
                            )}
                          </Box>
                        </Box>
                      </Fade>
                    </Modal>

                    <label className="block text-sm font-medium text-gray-700 mt-3">
                      Booking attachments
                    </label>

                    {/* Attachment tags */}
                    <div className="mb-4">
                      <div className="flex flex-wrap gap-2">
                        {[
                          ...(Array.isArray(selectedBooking?.image) ? selectedBooking.image : selectedBooking?.image ? [selectedBooking.image] : [])
                            .map((url: string, i: number) => ({
                              label: `Booking Image ${i + 1}`,
                              url,
                            })),
                          ...(Array.isArray(selectedBooking?.signature) ? selectedBooking.signature : selectedBooking?.signature ? [selectedBooking.signature] : [])
                            .map((url: string, i: number) => ({
                              label: selectedBooking.signature?.length > 1 ? `Signature ${i + 1}` : "Customer Signature",
                              url,
                            }))
                        ]
                          .map((attachment, idx) => (
                            <button
                              key={`${attachment.label}-${idx}`}
                              type="button"
                              onClick={() => {
                                setPreviewAsset(attachment);
                                setIsAssetModalOpen(true);
                              }}
                              className="inline-flex items-center gap-2 px-3 py-1.5 mt-4 rounded-md border border-[#00B56C] border-opacity-20 text-[#00B56C] text-xs font-semibold bg-[#00B56C] bg-opacity-10 transition"
                            >
                              {attachment.label}
                            </button>
                          ))}
                      </div>
                      {(!selectedBooking?.image || (Array.isArray(selectedBooking.image) ? selectedBooking.image.length === 0 : false)) &&
                        (!selectedBooking?.signature || (Array.isArray(selectedBooking.signature) ? selectedBooking.signature.length === 0 : false)) && (
                          <p className="text-sm text-gray-500 mt-2">No attachments available</p>
                        )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </CustomModal>
      )}
    </div>
  );
};

export default AdvanceSearch;

