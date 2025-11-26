"use client";
import React, { useEffect, useState, useRef, useMemo, useCallback, memo } from "react";
import dynamic from "next/dynamic";
import { useSession } from "next-auth/react";
import { Toaster, toast } from "react-hot-toast";
import { Table, Tooltip, Tag, Dropdown, TimePicker } from "antd";
import Image from "next/image";
import { CloseCircleOutlined, CarOutlined, CopyOutlined } from "@ant-design/icons";
import moment from "moment";
import Select from "react-select";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEdit, faTrashAlt } from "@fortawesome/free-solid-svg-icons";
import { faRotateLeft } from "@fortawesome/free-solid-svg-icons";
import { faSave   } from '@fortawesome/free-solid-svg-icons';
import { faFileLines   } from '@fortawesome/free-solid-svg-icons';

import {
  CheckCircleOutlined,
  EyeOutlined,
  EditOutlined,
  RollbackOutlined,
  SendOutlined
} from "@ant-design/icons";

import {
  createBooking,
  getAllVehicleByUserId,
  getBooking,
  GetDriverDataByClientId,
  vehicleListByClientId,
  deleteBooking,
  updateBooking,
  RecoverBooking,
  postDriverDataAssignByClientId,
  getSearchAddress,
  getCurrentAddress,
  getVehicleDataByClientId,
  AuditTrialReport,
} from "@/utils/API_CALLS";
import { DeviceAttach } from "@/types/vehiclelistreports";
import { pictureVideoDataOfVehicleT } from "@/types/videoType";
import L from "leaflet"; // Moved to dynamic import to fix SSR
import { useMap } from "react-leaflet"; // Moved to dynamic import
import DatePicker from "react-datepicker";
import { addWeeks, format } from "date-fns";
import "react-datepicker/dist/react-datepicker.css";
import CustomModal from "@/components/General/CustomModal";
/* import { TimePicker } from "antd"; */
import 'antd/dist/reset.css'; // ✅ For Ant Design v5
import dayjs from "dayjs";
import "dayjs/locale/en-gb"; // ensures 24-hour locale
import customParseFormat from "dayjs/plugin/customParseFormat";
dayjs.extend(customParseFormat);
import { Modal, Backdrop, Fade, Box } from "@mui/material";
import AdvanceSearch from "./AdvanceSearch";



/////////////////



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

// Additional dynamic imports for components that were causing SSR issues
const LayersControl = dynamic(
  () => import("react-leaflet").then((module) => module.LayersControl),
  { ssr: false }
);

import "./index.css";
import "leaflet/dist/leaflet.css";
import uniqueDataByIMEIAndLatestTimestamp from "@/utils/uniqueDataByIMEIAndLatestTimestamp";
import { VehicleData } from "@/types/vehicle";
import { socket } from "@/utils/socket";
import LiveCars from "../LiveTracking/LiveCars";
import { ClientSettings } from "@/types/clientSettings";

import { redirect } from "next/navigation";
import { onMessage } from "firebase/messaging";
import { messaging } from "../../utils/firebaseConfig";
// import { LoadScript } from "@react-google-maps/api";
// import MapComponent from "@/app/Bookings/direction";
import { calculateZoomCenter } from "@/utils/JourneyReplayFunctions";
// import { usePlacesAutocomplete } from "./usePlaceAutoComplet";
import AddressAutocomplete from "./AddressautoComplete";

// const libraries: ("places")[] = ["places"];
const BaseLayer = dynamic(
  () => import("react-leaflet").then((mod) => mod.LayersControl.BaseLayer),
  { ssr: false }
);

function Bookings() {
  const { data: session } = useSession();
  const [isClient, setIsClient] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [period, setPeriod] = useState("today");
  useEffect(() => {
    setIsClient(true);
  }, []);
  // const { BaseLayer } = LayersControl;

  const daysOptions = useMemo(() => [
    { value: "monday", label: "Mon" },
    { value: "tuesday", label: "Tue" },
    { value: "wednesday", label: "Wed" },
    { value: "thursday", label: "Thur" },
    { value: "friday", label: "Fri" },
    { value: "saturday", label: "Sat" },
    { value: "sunday", label: "Sun" },
  ], []);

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
    status: ""
  };
  const [modalOpen, setModalOpen] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [bookings, setbookings] = useState<any[]>([]);
  const [menuVisible, setMenuVisible] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });
  const [cancelModal, setCancelModal] = useState(false);
  const [dispatchModal, setDispatchModal] = useState(false);
  const [recoverModal, setRecoverModal] = useState(false);
  const [recoverDriver, setRecoverDriver] = useState<any>(null);

  const [recoverSelectedVehicle, setRecoverSelectedVehicle] = useState<any>(null);
  const [driverCtxVisible, setDriverCtxVisible] = useState(false);
  const [driverCtxPos, setDriverCtxPos] = useState({ x: 0, y: 0 });
  const [pickupPoint, setPickup] = useState<{
    address: string | null;
    lat: number | null;
    lng: number | null;
  }>({
    address: "",
    lat: null,
    lng: null,
    // lat: 24.89991082510067, lng: 67.10752562007359
  });
  const [destinationPoint, setDestination] = useState<{
    address: string | null;
    lat: number | null;
    lng: number | null;
  }>({
    address: "",
    lat: null,
    lng: null,
    // lat: 24.898568771127, lng: 67.11744062181613
  });

  const [previewAsset, setPreviewAsset] = useState<{ label: string; url: string } | null>(null);
  const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
  const [formdata, setFormData] = useState(defaultFormData);
  const [updatedformdata, setupdatedFormData] = useState();
  useEffect(() => {
    const hideCtx = (e: any) => setDriverCtxVisible(false);
    const hideOnEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') setDriverCtxVisible(false); };
    window.addEventListener('click', hideCtx);
    window.addEventListener('scroll', hideCtx, true);
    window.addEventListener('keydown', hideOnEsc);
    return () => {
      window.removeEventListener('click', hideCtx);
      window.removeEventListener('scroll', hideCtx, true);
      window.removeEventListener('keydown', hideOnEsc);
    };
  }, []);
  //console.log("formdata",formdata);
  useEffect(() => {
    const handleSpacePress = (event: KeyboardEvent) => {
      if (event.code === "Space" || event.key === " ") {
        const isInputActive = ["INPUT", "TEXTAREA"].includes((event.target as HTMLElement)?.tagName || "") || (event.target as HTMLElement)?.isContentEditable;
        if (!isInputActive) {
          event.preventDefault();
          setModalOpen(true);
          //  setFormData(defaultFormData);
          setFormData({
            ...defaultFormData,
            time: moment().tz(session.timezone).format("HH:mm"),
            date: moment().tz(session.timezone).format("YYYY-MM-DD"),
          });
          setisEdit(false);
        }
      }
    };

    window.addEventListener("keydown", handleSpacePress);
    return () => window.removeEventListener("keydown", handleSpacePress);
  }, [defaultFormData]);
  const [bookingUpdate, setUpdateBooking] = useState(null);
  const [category, setCategory] = useState<string>("both");
  // const [selectedBooking, setSelectedBooking] = useState(null);
  const [copyBooking, setCopyBooking] = useState(false);
  const [pasteButton, setPasteButton] = useState(false);
  //console.log("sssss",bookingUpdate);
  const [viewModal, setViewModal] = useState(false);
  const attachmentImageStyles = useMemo(() => ({
    width: "auto",
    height: "auto",
    maxWidth: "90vw",
    maxHeight: "90vh",
    objectFit: "contain",
    display: "block",
    backgroundColor: "transparent",
  }), []);

  const menuItems = [
    {
      key: "Copy Booking",
      icon: <CopyOutlined style={{ color: "#6B7280", fontSize: "18px" }} />,
      label: (
        <span style={{ fontWeight: "bold", fontSize: "16px", color: "#6B7280" }}>
          Copy Booking
        </span>
      ),
      onClick: () => {
        setCopyBooking(true);
        //   setFormData(bookingUpdate)
      },
    },

    ...(bookingUpdate?.status?.toString()?.toLowerCase() === "pending" && period !== "incomplete"
      ? [
        {
          key: "dispatch",
          icon: <CarOutlined style={{ color: "#4F46E5", fontSize: "18px" }} />,
          label: (
            <span style={{ fontWeight: "bold", fontSize: "16px", color: "#4F46E5" }}>
              Dispatch
            </span>
          ),
          onClick: () => {
            if (bookingUpdate?.driverId != null) {
              toast.error("Booking Already Dispatched");
              return;
            }
            setDispatchModal(true);
            setMenuVisible(false);
          },
        },
      ]
      : []),
    ...(bookingUpdate?.status?.toString()?.toLowerCase() !== "cancelled" &&
      bookingUpdate?.status?.toString()?.toLowerCase() !== "complete"
      ? [
        {
          key: "Complete",
          icon: <CheckCircleOutlined style={{ color: "green", fontSize: "18px" }} />,

          label: (
            <span style={{ fontWeight: "bold", fontSize: "16px", color: "green" }}>
              Complete
            </span>
          ),
          onClick: async () => {
            if (!bookingUpdate?._id) return;
            const resp = await updateBooking({
              token: session?.accessToken as string,
              payload: { id: (bookingUpdate as any)._id, status: "complete" },
            });
            if (resp?.success) {
              toast.success("Booking Updated Successfully");
              getBookings();
            } else {
              toast.error(resp?.message || "Recall failed");
            }
            setMenuVisible(false);
          },
        } as any,
      ] : []),


    ...(bookingUpdate?.status?.toString()?.toLowerCase() === "cancelled"
      ? [
        {
          key: "recall",
          icon: <FontAwesomeIcon icon={faRotateLeft} style={{ color: "#F59E0B", fontSize: "18px" }} />,
          label: (
            <span style={{ fontWeight: "bold", fontSize: "16px", color: "#F59E0B" }}>
              Recall
            </span>
          ),
          onClick: async () => {
            if (!bookingUpdate?._id) return;
            const resp = await updateBooking({
              token: session?.accessToken as string,
              payload: { id: (bookingUpdate as any)._id, status: "pending" },
            });
            if (resp?.success) {
              toast.success("Booking recalled to pending");
              getBookings();
            } else {
              toast.error(resp?.message || "Recall failed");
            }
            setMenuVisible(false);
          },
        } as any,
      ]
      : []),
    ...(bookingUpdate?.status?.toString()?.toLowerCase() !== "cancelled" &&
      bookingUpdate?.status?.toString()?.toLowerCase() !== "complete"
      ? [
        {
          key: "cancel",
          icon: <CloseCircleOutlined style={{ color: "#DC2626", fontSize: "18px" }} />,
          label: (
            <span style={{ fontWeight: "bold", fontSize: "16px", color: "#DC2626" }}>
              Cancel
            </span>
          ),
          onClick: () => {
            setCancelModal(true);
            setMenuVisible(false);
          },
        } as any,
      ] : []),

    {
      key: "view",
      icon: <FontAwesomeIcon icon={faEdit} style={{ color: "#2563EB", fontSize: "18px" }} />,
      label: (
        <span style={{ fontWeight: "bold", fontSize: "16px", color: "#2563EB" }}>
          View
        </span>
      ),
      onClick: () => {
        // if (bookingUpdate) {
        //   setViewEditForm(bookingUpdate as any);
        //   const st = (bookingUpdate as any)?.status?.toString()?.toLowerCase();
        //   setIsViewEditing(st !== "complete");
        // }
        if (bookingUpdate?.status?.toString()?.toLowerCase() == "complete") {
          setViewModal(true);

        }
        else {
          setisEdit(true);
          // seed pickup/destination and route for edit modal
          const bu: any = bookingUpdate as any;
          if (bu?.pickupPoint) setPickup(bu.pickupPoint);
          if (bu?.destinationPoint) setDestination(bu.destinationPoint);
          if (bu?.coordinates?.length) setRouteCoords(bu.coordinates);
          setFormData(bu);
          setupdatedFormData({_id:bu._id })
          setEditModal(true);
          //setModalOpen(true); 
          setMenuVisible(false);
        }
        // setViewModal(true);

      },
    },
  ];
  const [isEdit, setisEdit] = useState(false);
  const [rawbookings, setRawbookings] = useState<any[]>([]);
  const [metadata, setMetaData] = useState({
    today: 0,
    pre: 0,
    recent: 0,
    complete: 0,
    cancel: 0,
    Scheduled: 0,
    incomplete: 0
  });

  useEffect(() => {
    const handleClick = () => setMenuVisible(false);

    // Attach listener
    document.addEventListener("click", handleClick);

    // Cleanup on unmount
    return () => {
      document.removeEventListener("click", handleClick);
    };
  }, []);



  // const [selectingField, setSelectingField] = useState<'pickup' | 'destination'>('pickup');
  // const [googlemodal, setGoogleModal] = useState(false);

  const [mapcenter, setMapcenter] = useState<{
    lat: number | null;
    lng: number | null;
  }>({ lat: null, lng: null });
  const [zoom, setZoom] = useState(12);
  const [mapcenterToFly, setMapcenterToFly] = useState<LatLngTuple | null>(
    null
  );
  const [zoomToFly, setzoomToFly] = useState(10);
  const [routeCoords, setRouteCoords] = useState([]);
  const [distance, setDistance] = useState("");
  const [duration, setDuration] = useState("");
  const [deleteModal, setDeleteModal] = useState(false);
  const [showdrivers, setShowDriver] = useState(false);
  const [allowMultiBook, setAllowMultiBook] = useState(false);

  const [id, setId] = useState("");
  const [selectedBookingIds, setSelectedBookingIds] = useState<string[]>([]);
  const [selectedDays, setSelectedDays] = useState([]);
  const [availableDays, setAvailableDays] = useState(daysOptions);
  const [numWeeks, setNumWeeks] = useState(1);
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(addWeeks(new Date(), 1));
  const [manualEndDate, setManualEndDate] = useState(false);
  const [advSearch, setAdvSearch] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [pdfBase64, setPdfBase64] = useState("");


  if (!session?.featureBookingApp) {
    redirect("/liveTracking");
  }

  const getBookings = useCallback(() => {
    if (!session?.accessToken || !session?.clientId || !session?.timezone) return;

    const today = moment()
      .tz(session.timezone)
      .clone()
      .startOf("day")
      .format("YYYY-MM-DD");

    getBooking({
      token: session.accessToken,
      query: { clientId: session.clientId },
    }).then((resp: any) => {
      if (resp?.success) {
        // Filter to show only parent bookings (multibooking=true, no parentId) or non-multibooking
        const parentBookings = resp.data.filter((booking: any) => {
          return booking.multiBooking == false;
        });

        // console.log("parentBookings",parentBookings);
        setRawbookings(parentBookings);
        setMetaData({
          today: parentBookings.filter((i) => i.date.toString() === today.toString() && i.status.toString() == "pending").length,

          pre: parentBookings.filter((i) => {
            return i.date.toString() > today.toString() && i.status.toString() === "pending";
          }).length,

          incomplete: parentBookings.filter((i) => {
            return i.date.toString() < today.toString() && (i.status !== "complete" && i.status !== "cancelled");
          }).length,

          recent: parentBookings.filter((i) => i.status.toString() !== "complete" && i.status.toString() !== "cancelled" && i.status.toString() !== "pending").length,

          complete: parentBookings.filter((i) => {
            return i.date.toString() === today.toString() && i.status.toString() === "complete";
          }).length,
          cancel: parentBookings.filter((i) => {
            return i.date.toString() === today.toString() && i.status.toString() === "cancelled";
          }).length,
        });
        setbookings(parentBookings);
      } else {
        toast.error(resp.message);
      }
    });
  }, [session?.accessToken, session?.clientId, session?.timezone]);
  const [clientSettings, setClientSettings] = useState<ClientSettings[]>([]);

  const [selectedVehicle, setSelectedVehicle] = useState<VehicleData | null>(
    null
  );

  useEffect(() => {
    const unsubscribe = onMessage(messaging, (payload) => {
      // Example: Show custom alert/toast
      if (payload?.notification) {
        if (payload?.notification.title?.includes("Driver")) {
          getdriverData();
        }

        if (payload?.notification.title?.includes("Booking")) {

          getBookings();
        }


      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const getclientSettings = async () => {
      if (session) {
        setClientSettings(session?.clientSetting);
        const centervalue = await session?.clientSetting.filter(
          (item: any) => item.PropertDesc == "Map"
        );
        const centerMapValue = centervalue.map(
          (item: any) => item.PropertyValue
        );
        if (centerMapValue) {
          const match = centerMapValue?.[0]?.match(
            /\{lat:([^,]+),lng:([^}]+)\}/
          );
          if (match) {
            const lat = parseFloat(match[1]);
            const lng = parseFloat(match[2]);

            if (!isNaN(lat) && !isNaN(lng)) {
              setMapcenter({ lat, lng });
            }
          }
        }

        const clientZoomSettings = await session?.clientSetting?.filter(
          (el) => el?.PropertDesc === "Zoom"
        )[0]?.PropertyValue;
        const zoomLevel = clientZoomSettings
          ? parseInt(clientZoomSettings)
          : 13;
        setZoom(zoomLevel);
      }
    };
    getclientSettings();
  }, []);

  useEffect(() => {
    if (pickupPoint?.lat && destinationPoint?.lat) {
      const getroutes = async () => {
        if (typeof window !== "undefined") {
          const res = await fetch(
            `/api/direction?origin=${pickupPoint?.lat},${pickupPoint?.lng}&destination=${destinationPoint?.lat},${destinationPoint?.lng}`
          );
          const { distance, duration, Polyline } = await res.json();
          const formattedDuration = duration
            .replace(/hours?/, "Hr")   // Replace hour/hours → Hr
            .replace(/mins?/, "m")   // Replace min/mins → min
            .trim();

          setRouteCoords(Polyline);
          setDistance(distance);
          setDuration(formattedDuration)

          const { zoomlevel, centerLat, centerLng } = calculateZoomCenter(
            Polyline.map((i) => {
              return { lat: i[0], lng: i[1] };
            })
          );

          setzoomToFly(zoomlevel);
          setMapcenterToFly([centerLat, centerLng]);
        }
      };
      if (pickupPoint?.lat && pickupPoint?.lng && destinationPoint?.lat && destinationPoint?.lng) {
        getroutes();
      }
    }
  }, [pickupPoint, destinationPoint]);

  //console.log("rawbookings",rawbookings);
  // Memoize columns to prevent re-creation on every render
  const columns = useMemo(() => [


    {
      title: (
        <input
          type="checkbox"
          onChange={(e) => {
            if (e.target.checked) {
              // Select all allocated bookings
              const allocatedIds = bookings
                .filter((b) => b.status?.toLowerCase() === "allocated")
                .map((b) => b._id);
              setSelectedBookingIds(allocatedIds);
            } else {
              // Deselect all
              setSelectedBookingIds([]);
            }
          }}
          checked={
            bookings.filter((b) => b.status?.toLowerCase() === "allocated").length > 0 &&
            selectedBookingIds.length === bookings.filter((b) => b.status?.toLowerCase() === "allocated").length
          }
          className="form-checkbox h-4 w-4 ml-3"
          style={{ accentColor: "green" }}
        />
      ),
      key: "select",
      width: 50,
      fixed: "left" as const,
      render: (_, record) => {
        const isAllocated = record.status?.toLowerCase() === "allocated";
        return (
          <input
            type="checkbox"
            disabled={!isAllocated}
            checked={selectedBookingIds.includes(record._id)}
            onChange={(e) => {
              if (e.target.checked) {
                setSelectedBookingIds((prev) => [...prev, record._id]);
              } else {
                setSelectedBookingIds((prev) => prev.filter((id) => id !== record._id));
              }
            }}
            className="form-checkbox h-4 w-4"
            style={{ accentColor: "green", cursor: isAllocated ? "pointer" : "not-allowed" }}
          />
        );
      },
    },
    {
      title: "REF",
      dataIndex: "refNo",
      key: "refNo",
      width: 100, // Fixed width
      ellipsis: {
        showTitle: false,
      },
      render: (text) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          {text}
        </Tooltip>
      ),
    },
    {
      title: "Pickup Point",
      dataIndex: "pickup",
      key: "pickup",
      align: "left",
      width: 180, // Fixed width for better control
      ellipsis: {
        showTitle: false, // Prevents default title attribute, use custom Tooltip
      },
      render: (text) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          {text}
        </Tooltip>
      ),
    },
    {
      title: "Destination",
      dataIndex: "destination",
      key: "destination",
      align: "left",
      width: 180, // Fixed width
      ellipsis: {
        showTitle: false,
      },
      render: (text) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          {text}
        </Tooltip>
      ),
    },
    {
      title: "Vehicle Reg",
      dataIndex: "vehicleReg",
      key: "vehicleReg",
      width: 100, // Fixed width for consistency
      ellipsis: {
        showTitle: false,
      },
      render: (text) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          {text}
        </Tooltip>
      ),
    },
    {
      title: "Driver",
      dataIndex: "driver",
      key: "driver",
      width: 100, // Fixed width
      ellipsis: {
        showTitle: false,
      },
      render: (text) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          {text}
        </Tooltip>
      ),
    },
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
      width: 100, // Fixed width
      ellipsis: {
        showTitle: false,
      },
      render: (text) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          {text}
        </Tooltip>
      ),
    },
    {
      title: "Contact",
      dataIndex: "contact",
      key: "contact",
      width: 100, // Fixed width
      ellipsis: {
        showTitle: false,
      },
      render: (text) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          {text}
        </Tooltip>
      ),
    },
    {
      title: "Email",
      dataIndex: "email",
      key: "email",
      width: 150, // Fixed width
      ellipsis: {
        showTitle: false,
      },
      render: (text) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          {text}
        </Tooltip>
      ),
    },
    /*   {
        title: "Driver Notes",
        dataIndex: "description",
        key: "description",
        width: 150, // Fixed width
        ellipsis: {
          showTitle: false,
        },
        render: (text) => (
          <Tooltip placement="topLeft" title={text}>
            {text}
          </Tooltip>
        ),
      }, */
    {
      title: "Date Time",
      dataIndex: "datetime",
      key: "datetime",
      width: 140, // Fixed width for date/time
    },

    {
      title: "Status",
      dataIndex: "status",
      key: "status", // Key should match dataIndex for unique identification
      width: 100, // Fixed width
      render: (status: any, record: any) => {
        let color;
        switch (status) {

          case "allocated":
            color = "warning"; // Blue, indicates it's in the system/being processed
            break;
          case "start":
            color = "volcano"; // Orange/Red, indicates active movement
            break;
          case "arrived":
            color = "cyan"; // Cyan, indicates arrival
            break;
          case "inTrip":
            color = "geekblue"; // Blue, indicates trip in progress
            break;
          case "approaching":
            color = "purple"; // Purple, indicates nearing destination
            break;
          case "complete":
            color = "success"; // Green, indicates successful completion
            break;

          case "pending":
            color = "processing";
            // color = "warning"; // Yellow, indicates waiting/not started yet
            break;
          case "pendingAccept":
            color = "magenta"; // Magenta, indicates the task is delayed or encountering issues
            break;
          case "pendingStart":
            color = "gold"; // Gold, indicates temporarily on hold or paused
            break;

          default:
            color = "default"; // Grey for unknown/unexpected status
        }

        if (status === "complete" && record.signature) {
          return (
            <Tooltip
              placement="topLeft"
              title={
                <div className="flex flex-col items-center">
                  <span>{status}</span>
                  <Image
                    src={
                      record.signature
                      // "https://vtracksolutions.s3.eu-west-2.amazonaws.com/images/signature.png"
                    }
                    alt="status"
                    className="mt-2 rounded-md"
                    width={120}
                  />
                </div>
              }
            >
              <Tag color={color}>{status.toUpperCase()}</Tag>
            </Tooltip>
          );
        }

        return <Tag color={color}>{status.toUpperCase()}</Tag>;
      },
    },

  ], [bookings, selectedBookingIds]);

  const handleInputChangeJourney = useCallback((e: any) => {
    const newValue = e.target.value;
    setFormData((prev) => {
      if (prev.journey === newValue) return prev;
      return { ...prev, journey: newValue };
    });
  }, []);

  const handleInputChangeConfirmEmail = useCallback((e: any) => {
    setFormData((prev) => ({ ...prev, confirmEmail: !prev.confirmEmail }));
      setupdatedFormData((prev) => ({...prev, confirmEmail: !prev.confirmEmail}))
  }, []);

  const handleInputChangesignature = useCallback((e: any) => {
    setFormData((prev) => ({ ...prev, Allowsignature: !prev.Allowsignature }));
       setupdatedFormData((prev) => ({...prev, Allowsignature: !prev.Allowsignature}))
  }, []);

  const handleInputChangeAllowImage = useCallback((e: any) => {
    setFormData((prev) => ({ ...prev, AllowImage: !prev.AllowImage }));
       setupdatedFormData((prev) => ({...prev,  AllowImage: !prev.AllowImage}))
  }, []);

  const [vehicleList, setVehicleList] = useState<DeviceAttach[]>([]);
  const [DriverData, setDriverData] = useState<pictureVideoDataOfVehicleT[]>(
    []
  );

  const [Drivertracking, setDriverTracking] = useState<
    pictureVideoDataOfVehicleT[]
  >([]);

  const [driverOptions, setDriverOptions] = useState<any[]>([]);

  const vehicleListData = useCallback(async () => {
    if (!session?.accessToken) return;

    try {
      if (session?.userRole == "Admin" || session?.userRole == "SuperAdmin") {
        if (session.clientId) {
          const Data = await vehicleListByClientId({
            token: session.accessToken,
            clientId: session.clientId,
          });
          setVehicleList(Data.data);
        }
      } else {
        if (session.userId) {
          const Data = await getAllVehicleByUserId({
            token: session.accessToken,
            userId: session.userId,
          });
          setVehicleList(Data.data);
        }
      }
    } catch (error) {
      console.error("Error fetching vehicle list:", error);
    }
  }, [session?.accessToken, session?.clientId, session?.userId, session?.userRole]);

  const getdriverData = useCallback(async () => {
    if (!session?.accessToken || !session?.clientId) return;

    const response = await GetDriverDataByClientId({
      token: session.accessToken,
      clientId: session.clientId,
    });
    let drivers = response
      .filter((item: any) => item.isDeleted === false)
      .sort((a: any, b: any) =>
        a.isOnline === b.isOnline ? 0 : a.isOnline ? -1 : 1
      );
    setDriverData(drivers);
    setDriverTracking(
      drivers
        .filter((item: any) => item.GpsElement?.Y && item.GpsElement?.X)
        .map((i) => {
          return {
            ...i,
            gps: {
              latitude: i?.GpsElement?.Y,
              longitude: i?.GpsElement?.X,
            },
            vehicleReg: `${i.driverfirstName || ""} ${i.driverMiddleName || ""} ${i.driverLastName || ""
              }`.trim(),
            vehicleStatus: "Parked",
          };
        })
    );

    setDriverOptions(
      drivers.map((i) => ({
        label: `${i.driverfirstName || ""} ${i.driverMiddleName || ""} ${i.driverLastName || ""
          }`.trim(),
        value: i._id,
      }))
    );
  }, [session?.clientId]);



  useEffect(() => {
    //console.log("outer");
    if (copyBooking && pasteButton) {
      // console.log("inner");

      const { _id, refNo, client, ...remainingData } = bookingUpdate;

      setFormData({
        ...defaultFormData,
        ...remainingData,
      });
      setPasteButton(false)
      setCopyBooking(false);
    }
  }, [copyBooking, pasteButton]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      getdriverData();
      vehicleListData();
      getBookings();
    }
  }, [getdriverData, vehicleListData, getBookings]);
  const fetchTimeoutGraphQL = 60 * 1000; //60 seconds
  const [isOnline, setIsOnline] = useState(false);
  const [updatedData, setUpdateData] = useState<VehicleData[]>([]);
  const carData = useRef<VehicleData[]>([]);

  useEffect(() => {
    setIsOnline(navigator.onLine);
  }, []);



  const [isFirstTimeFetchedFromGraphQL, setIsFirstTimeFetchedFromGraphQL] =
    useState(false);

  useEffect(() => {
    let interval = setInterval(() => {
      setIsFirstTimeFetchedFromGraphQL((prev) => !prev);
      getdriverData();
    }, fetchTimeoutGraphQL); // Runs every fetchTimeoutGraphQL seconds

    return () => {
      clearInterval(interval); // Clean up the interval on component unmount
    };
  }, [isOnline, session?.clientId]);
  ///get vehicle data

  useEffect(() => {
    async function dataFetchHandler() {
      if (session?.clientId) {
        const clientVehicleData = await getVehicleDataByClientId(
          session?.clientId
        );

        if (clientVehicleData?.data?.Value) {
          let parsedData = JSON.parse(
            clientVehicleData?.data?.Value
          )?.cacheList;

          let uniqueData = uniqueDataByIMEIAndLatestTimestamp(
            parsedData
          ).filter((i) => {
            return i.DriverName != "" && i.DriverName != null;
          });

          setUpdateData(uniqueData);
          carData.current = uniqueData;
        }
      }
    }
    dataFetchHandler();
  }, [isFirstTimeFetchedFromGraphQL]);

  useEffect(() => {
    if (updatedData && updatedData.length > 0) {
      const positions: LatLng[] = updatedData.map((data) =>
        L.latLng(data.gps.latitude, data.gps.longitude)
      );

      const bounds = L.latLngBounds(positions);
      var zoom;
      var center: LatLng | undefined;

      if (bounds.isValid()) {
        center = bounds.getCenter();
        /*  setMapCoordinates(center); */
        setMapcenterToFly(center);
        const lats = updatedData.map((data) => data.gps.latitude);
        const lngs = updatedData.map((data) => data.gps.longitude);

        const minLat = Math.min(...lats);
        const maxLat = Math.max(...lats);
        const minLng = Math.min(...lngs);
        const maxLng = Math.max(...lngs);

        const latDistance = maxLat - minLat;
        const lngDistance = maxLng - minLng;

        const latZoom = Math.floor(Math.log2(360 / (0.5 * latDistance)));
        const lngZoom = Math.floor(Math.log2(360 / (0.5 * lngDistance)));

        zoom = Math.min(latZoom, lngZoom);
        setzoomToFly(zoom);
      }
    }
  }, [carData.current, updatedData]);
  useEffect(() => {
    if (isOnline && session?.clientId) {
      try {
        socket.io.opts.query = { clientId: session?.clientId };
        socket.connect();

        const handleMessage = async (data: { cacheList: VehicleData[] } | null | undefined) => {
          if (data === null || data === undefined) {
            return;
          }

          const uniqueData = uniqueDataByIMEIAndLatestTimestamp(
            data?.cacheList
          ).filter((i) => {
            return i.DriverName != "" && i.DriverName != null;
          });

          setUpdateData(uniqueData);
          carData.current = uniqueData;
        };

        socket.on("message", handleMessage);

        return () => {
          socket.off("message", handleMessage);
          socket.disconnect();
        };
      } catch (err) {
        console.error("Socket connection error:", err);
      }
    }

    if (!isOnline) {
      socket.disconnect();
    }
  }, [isOnline, session?.clientId]);
  const handleInputChangeVehicle = useCallback((e: any) => {
    if (e?.value) {
      setFormData((prev) => ({ ...prev, vehicleId: e.value }));
    }
      setupdatedFormData((prev) => ({
                              ...prev,
                              vehicleId: e.value,
                            }))
  }, []);

  const serviceOptions = useMemo(() => [
    { value: "engineering", label: "Engineering", timer: 30 },
    { value: "support", label: "Support", timer: 20 },
    { value: "IT", label: "IT", timer: 40 },
    { value: "cleaning", label: "Cleaning", timer: 40 },
  ], []);

  const handleInputChangeServiceType = useCallback((e: any) => {
    if (e?.value) {
      setFormData((prev) => ({
        ...prev,
        serviceType: e.value,
        timer: serviceOptions.find((i) => i.value == e?.value)?.timer,
      }));
        setupdatedFormData((prev) => ({
                              ...prev,
                              serviceType: e.value,
        timer: serviceOptions.find((i) => i.value == e?.value)?.timer,
                            }))
    }
  }, [serviceOptions]);

  // const handleInputChangeDriver = useCallback((e: any) => {
  //   if (e?.value) {
  //     let vehicle: string | undefined = vehicleList.find(
  //       (i: DeviceAttach) => i.driverId == e.value
  //     )?._id;

  //     setFormData((prev) => ({
  //       ...prev,
  //       driverId: e.value,
  //       vehicleId: vehicle
  //         ? vehicle
  //         : formdata.vehicleId
  //           ? formdata.vehicleId
  //           : null
  //     }));
  //   }
  // }, [vehicleList, formdata.vehicleId]);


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
        : prev.vehicleId
          ? prev.vehicleId
          : null
    }));
      setupdatedFormData((prev) => ({
                              ...prev,
      driverId: e.value,
      vehicleId: vehicle
        ? vehicle
        : prev.vehicleId
          ? prev.vehicleId
          : null
                            }))
  } else {
    // When deselecting driver
    setFormData((prev) => ({
      ...prev,
      driverId: null,
     
    }));
      setupdatedFormData((prev) => ({
                              ...prev,
      driverId: null,
                            }))
  }
}, [vehicleList]);


  const options = useMemo(() =>
    vehicleList?.map((item: any) => ({
      value: item._id,
      label: item.vehicleReg,
    })) || [], [vehicleList]);

  const [addresses, setAddresses] = useState<[]>([]);
  const [query, setquery] = useState("");
  const [addresses1, setAddresses1] = useState<[]>([]);
  const [query1, setquery1] = useState("");

   const handleOpenModal = async (bookingId: string) => {
    try {
    
      const res = await AuditTrialReport({
          token: session?.accessToken,
          id: bookingId
        });

     // const data = await res.json();

      if (res.success) {
        //  setPdfBase64(res.data.pdfData);  // <--- save PDF base64
        //  setOpenModal(true);          // <--- open modal

        const byteCharacters = atob(res.data.pdfData);
      const byteNumbers = Array.from(byteCharacters, char => char.charCodeAt(0));
      const byteArray = new Uint8Array(byteNumbers);

      const blob = new Blob([byteArray], { type: "application/pdf" });
      const blobUrl = URL.createObjectURL(blob);

      window.open(blobUrl, "_blank"); 
      }
      else{

      }
    } catch (err) {
      console.error(err);
    }
  };


  /*  const optionsCitys: any = useMemo(() =>
     query != ""
       ? [
         { label: query },
         ...addresses?.map((item: any) => ({
           value: JSON.stringify(item),
           label: item.display_name,
         })),
       ]
       : formdata.pickup != ""
         ? [{ label: formdata.pickup }]
         : [], [query, addresses, formdata.pickup]);
 
   const optionsCitys2: any = useMemo(() =>
     query1 != ""
       ? [
         { label: query1 },
         ...addresses1?.map((item: any) => ({
           value: JSON.stringify(item),
           label: item.display_name,
         })),
       ]
       : formdata.destination != ""
         ? [{ label: formdata.destination }]
         : [], [query1, addresses1, formdata.destination]); */

  const bookingTypeOptions = useMemo(() => [
    { label: "Local", value: "local" },
    { label: "Web", value: "web" },
    { label: "On Call", value: "call" },
  ], []);
  const handleSubmit = useCallback((e) => {
    e.preventDefault();

    if (formdata.date == "") {
      toast.error("Enter Date");
      return;
    }
    if (formdata.time == "") {
      toast.error("Enter Time");
      return;
    }

    if (category === "pickup" || category === "both") {
      if (!formdata.pickup) {
        toast.error("Pickup field is Compulsory");
        return;
      }
    }
    if (category === "destination" || category === "both") {
      if (!formdata.destination) {
        toast.error("Destination field is Compulsory");
        return;
      }
    }
    if (formdata.contact == "") {
      toast.error("Mobile No field is Compulsory");
      return;
    }

    if (isEdit == true) {

      // const payload = {
      //     ...formdata,
      //     pickupPoint,
      //     destinationPoint,
      //     coordinates: routeCoords,
      //     status: bookings.find((i) => { i._id == formdata._id })?.driverId == formdata.driverId ? formdata.status : "allocated"
      //   }
      //   console.log("object", payload, updatedformdata);
      //   return
      updateBooking({
        token: session?.accessToken,
        // payload: {
        //   ...formdata,
        //   pickupPoint,
        //   destinationPoint,
        //   coordinates: routeCoords,
        //   status: bookings.find((i) => { i._id == formdata._id })?.driverId == formdata.driverId ? formdata.status : "allocated"
        // },
        payload:{
          ...updatedformdata
        }
      }).then((resp) => {
        if (resp?.success) {
          toast.success(resp.message);
          getBookings();
          setModalOpen(false);
          setDuration("")
          setDistance("")
          setFormData(defaultFormData);
          setisEdit(false);
          setPickup({ address: "", lat: null, lng: null });
          setDestination({ address: "", lat: null, lng: null });
          setRouteCoords([]);
          setEditModal(false);
          setFormData(defaultFormData);
          setisEdit(false);
          setAllowMultiBook(false)
          return;
        } else {
          toast.error(resp.message);
          return;
        }
      });
    } else {
      const { _id, id, ...formDataWithoutId } = formdata;
      const payload = {
        ...formDataWithoutId,
        selectedDays,
        startingAt: startDate,
        endingAt: endDate,
        numWeeks,
        category,
        pickupPoint,
        destinationPoint,
        coordinates: routeCoords,
        status: formdata.driverId ? "allocated" : "pending"

      }

      createBooking({
        token: session?.accessToken,
        payload
      }).then((resp) => {
        if (resp?.success) {
          toast.success(resp.message);
          getBookings();
          setModalOpen(false);
          setFormData(defaultFormData);
          setisEdit(false);
          setPickup({ address: "", lat: null, lng: null });
          setDestination({ address: "", lat: null, lng: null });
          setRouteCoords([]);
          setAllowMultiBook(false)
          setSelectedDays([])
          setNumWeeks(1)
          setStartDate(new Date())
          setEndDate(addWeeks(new Date(), 1))
          return;
        } else {
          toast.error(resp.message);
          return;
        }
      });
    }
  }, [formdata, isEdit, session?.accessToken, pickupPoint, destinationPoint, routeCoords, bookings, selectedDays, startDate, endDate, numWeeks, category, getBookings, defaultFormData]);

  const handleMultiBooking = useCallback(async () => {
    setAllowMultiBook((prev) => !prev);
    if (allowMultiBook == false) {
      setFormData((prev) => ({ ...prev, multiBooking: true }));
    } else {
      setFormData((prev) => ({ ...prev, multiBooking: false }));
    }
  }, [allowMultiBook]);

  const [filterValue, setFilterValue] = useState("");

  const filterValueChange = useCallback((e) => {
    const filterValue = e.target?.value.toLowerCase();
    setFilterValue(filterValue);
  }, []);

  const filterByPeriod = (list, today, period) => {
    switch (period) {
      case "today":
        return list.filter(i => i.date === today && i.status === "pending");

      case "Recent":
        return list.filter(i =>
          i.status !== "complete" &&
          i.status !== "cancelled" &&
          i.status !== "pending"
        );

      case "Complete":
        return list.filter(i => i.date === today && i.status === "complete");

      case "Pre":
        return list.filter(i => i.date > today && i.status === "pending");

      case "incomplete":
        return list.filter(i =>
          i.date < today &&
          i.status !== "complete" &&
          i.status !== "cancelled"
        );

      case "cancelled":
        return list.filter(i => i.date === today && i.status === "cancelled");

      case "Scheduled":
        return list.filter(i => i.status === "Scheduled");

      case "future":
        return list.filter(i => {
          const inputDate = new Date(i.date);
          inputDate.setHours(0, 0, 0, 0);

          let d = new Date(today);
          d.setHours(0, 0, 0, 0);

          return i.status === "Allocated" && inputDate > d;
        });

      default:
        return list;
    }
  };

  const filterBySearch = (list, term) => {
    if (!term) return list;

    const value = term.toLowerCase();

    return list.filter(item =>
      [
        item.driver,
        item.vehicleReg,
        item.name,
        item.email,
        item.contact,
        item.pickup,
        item.destination,
        item.description,
        item.datetime,
        item.status
      ]
        .filter(Boolean) // avoid undefined errors
        .some(field => field.toLowerCase().includes(value))
    );
  };

  useEffect(() => {
    const today = moment()
      .tz(session?.timezone)
      .clone()
      .startOf("day")
      .format("YYYY-MM-DD");

    // 1: Filter by period
    let periodFiltered = filterByPeriod(rawbookings, today, period);

    // 2: Apply search on top of it
    let finalList = filterBySearch(periodFiltered, filterValue);

    setbookings(finalList);
    setSelectedBookingIds([]);
  }, [period, rawbookings, filterValue]);


  const SetViewfly = memo(({ coords, zoom }: { coords: any; zoom: number }) => {
    const map = useMap();
    useEffect(() => {
      if (coords && !Number.isNaN(coords[0]) && coords[0] != null) {
        map.flyTo(coords, zoom);
      }
    }, [coords, zoom, map]);
    return null;
  });

  const FitRouteBounds = memo(() => {
    const map = useMap();
    useEffect(() => {
      if (routeCoords && routeCoords.length > 1) {
        // @ts-ignore
        const bounds = L.latLngBounds(routeCoords.map((p: any) => L.latLng(p[0], p[1])));
        if (bounds.isValid()) map.fitBounds(bounds, { padding: [20, 20] });
      } else if ((bookingUpdate as any)?.coordinates?.length > 1) {
        const coords = (bookingUpdate as any).coordinates;
        // @ts-ignore
        const bounds = L.latLngBounds(coords.map((p: any) => L.latLng(parseFloat(p[0]), parseFloat(p[1]))));
        if (bounds.isValid()) map.fitBounds(bounds, { padding: [20, 20] });
      }
    }, [map, routeCoords, bookingUpdate]);
    return null;
  });

  // Memoize handler for dispatching selected bookings
  const handleDispatchSelected = useCallback(async () => {
    if (selectedBookingIds.length === 0) {
      toast.error("Please select at least one booking");
      return;
    }

    try {
      // Update all selected bookings to "pendingAccept" status
      const updatePromises = selectedBookingIds.map((bookingId) => {
        const booking = bookings.find((b) => b._id === bookingId);
        return updateBooking({
          token: session?.accessToken,
          payload: {
            id: bookingId,
            status: "pendingAccept",
          },
        });
      });

      const results = await Promise.all(updatePromises);

      // Check if all updates were successful
      const allSuccessful = results.every((resp) => resp?.success);

      if (allSuccessful) {
        toast.success(`${selectedBookingIds.length} booking(s) dispatched successfully`);
        setSelectedBookingIds([]);
        getBookings();
      } else {
        toast.error("Some bookings failed to update");
        getBookings();
      }
    } catch (error) {
      toast.error("Error dispatching bookings");
      console.error(error);
    }
  }, [selectedBookingIds, bookings, session?.accessToken, getBookings]);




  // Memoize handle selecting a day
  const handleDaySelect = useCallback((option) => {
    if (!option) return;
    setSelectedDays((prev) => [...prev, option]);
    setAvailableDays((prev) => prev.filter((day) => day.value !== option.value));
  }, []);

  // Memoize handle deselecting a day
  const removeDay = useCallback((day) => {
    setSelectedDays((prev) => prev.filter((d) => d.value !== day.value));
    setAvailableDays((prev) => [...prev, day].sort((a, b) => daysOptions.findIndex(d => d.value === a.value) - daysOptions.findIndex(d => d.value === b.value)));
  }, [daysOptions]);

  // Auto update end date if not manually changed
  useEffect(() => {
    if (!manualEndDate) {
      setEndDate(addWeeks(startDate, numWeeks));
    }
  }, [startDate, numWeeks, manualEndDate]);






  return (
    <div className="flex flex-col ">
      <p className="bg-green px-2 sm:px-4   border-t text-center text-lg sm:text-xl md:text-2xl text-white font-bold">
        Manage Bookings
      </p>
      {advSearch == true ? (
        <AdvanceSearch />
      ) : (

        <>
          {(period !== "Pre" && period !== "incomplete") && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 sm:gap-4 bg-white">

              <div className="xl:col-span-4 lg:col-span-4 md:col-span-4 sm:col-span-4 px-4 pb-3">

                <div className="relative w-full bg-white overflow-hidden max-h-[250px] min-h-[250px]  shadow-[0_0_10px_0_rgba(0,0,0,0.3)] rounded-lg">
                  <div className="text-lg flex bg-green justify-center text-white   font-popins">
                    Driver List
                  </div>

                  {/* Scroll wrapper for table body */}
                  <div className="overflow-y-auto max-h-[200px] px-2 pb-2 font-popins">
                    <table className="min-w-full table-auto border-collapse">
                      <thead className="bg-[#E2E8F0] sticky top-0 z-10">
                        <tr>
                          <th className="text-center py-2 px-2">Id No</th>
                          <th className="text-left py-2">Driver</th>
                          <th className="text-left py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {DriverData.length === 0 ? (
                          <tr>
                            <td colSpan="3" className="text-center text-gray-500 py-2">
                              No data found
                            </td>
                          </tr>
                        ) : (
                          DriverData.map((item) => {
                            const status = (item.status || "").toLowerCase();
                            return (
                              <tr
                                key={item.id}
                                className="border-b hover:bg-[oklch(96.2%_0.044_156.743)] cursor-pointer font-popins text-base"
                                onClick={() => {
                                  setSelectedVehicle({
                                    DriverName: `${item.driverfirstName || ""} ${item.driverMiddleName || ""} ${item.driverLastName || ""
                                      }`.trim(),
                                  });
                                }}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  if (status === "pending" || status === "complete") {
                                    setDriverCtxVisible(false);
                                    return;
                                  }
                                  setRecoverDriver(item);
                                  setDriverCtxPos({ x: e.clientX, y: e.clientY });
                                  setDriverCtxVisible(true);
                                }}
                              >
                                <td className="w-[30px] text-right px-5 py-1">{item?.driverIdNo}</td>
                                <td className="text-left py-1">
                                  {(item.driverfirstName + " " + item.driverMiddleName + " " + item.driverLastName)?.replaceAll(
                                    "undefined",
                                    ""
                                  )}
                                </td>
                                <td
                                  className={`break-words text-left py-1 ${status === "pending" ? "text-green" : "text-red"
                                    }`}
                                >
                                  {item?.status?.toUpperCase()}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>


                  {driverCtxVisible &&
                    recoverDriver &&
                    !["pending", "complete"].includes((recoverDriver.status || "").toLowerCase()) && (
                      <Dropdown
                        menu={{
                          items: [
                            {
                              key: "recover",
                              label: <span style={{ fontWeight: "bold", fontSize: "14px" }}>Recover</span>,
                              onClick: async () => {



                                const bookingId = recoverDriver?.bookingId || recoverDriver?._id;
                                if (!bookingId) {
                                  toast.error("Missing booking reference");
                                  return;
                                }

                                try {
                                  const resp = await RecoverBooking({
                                    token: session?.accessToken as string,
                                    payload: {
                                      id: bookingId,
                                      bookingId,
                                    },
                                  });

                                  if (resp?.success) {
                                    toast.success(resp?.message || "Recovered successfully");


                                    getBookings();
                                    getdriverData();
                                  } else {
                                    toast.error(resp?.message || "Failed to recover");
                                  }
                                } catch (e) {
                                  toast.error("Failed to recover");
                                }
                              },
                            },
                          ],
                        }}
                        open
                        trigger={[]}
                      >
                        <div
                          style={{
                            position: "fixed",
                            left: driverCtxPos.x,
                            top: driverCtxPos.y,
                            background: "transparent",
                            width: "1px",
                            height: "1px",
                            zIndex: 2000,
                          }}

                          onClick={() => setDriverCtxVisible(false)}
                        />
                      </Dropdown>
                    )}
                </div>
              </div>
              <div className="xl:col-span-8 lg:col-span-8 md:col-span-8 sm:col-span-4 px-4 pb-3">
                {isClient && mapcenter?.lat !== null && (
                  <div className="relative w-full bg-white shadow-[0_0_10px_0_rgba(0,0,0,0.3)] rounded-lg max-h-[250px] min-h-[250px] h-[250px] overflow-hidden z-0">
                    <MapContainer
                      center={mapcenter}
                      zoom={zoom}
                      whenCreated={() => setMapReady(true)}
                      style={{ height: "250px", width: "100%" }} // clean inline style
                    >
                      {session?.livemapType === "Google" && (
                        <LayersControl position="bottomright">
                          <>
                            {/* Google Map Layer */}
                            <BaseLayer checked name="Google Map">
                              <TileLayer
                                url={`https://{s}.googleapis.com/maps/vt?lyrs=m&x={x}&y={y}&z={z}&key=AIzaSyBy7miP3sEBauim4z2eh5ufzcC8YItPyBo`}
                                subdomains={["mt0", "mt1", "mt2", "mt3"]}
                                attribution="Google Maps"
                              />
                            </BaseLayer>
                            {/* Google Street View Layer */}
                            <BaseLayer name="Google Maps Street View">
                              <TileLayer
                                url={`https://{s}.googleapis.com/maps/vt?lyrs=s&x={x}&y={y}&z={z}&key=AIzaSyBy7miP3sEBauim4z2eh5ufzcC8YItPyBo`}
                                subdomains={["mt0", "mt1", "mt2", "mt3"]}
                                attribution="Street View"
                              />
                            </BaseLayer>
                          </>
                        </LayersControl>
                      )}
                      {session?.livemapType !== "Google" && (
                        <TileLayer
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright"></a>'
                        />
                      )}

                      <div
                        className="absolute lg:top-2 xl:top-2 md:top-2 top-5 right-2 
             bg-white shadow-md rounded-xl border border-green-500 px-2 py-1 flex items-center gap-2"
                        style={{ zIndex: 1000 }}
                      >
                        {[
                          {
                            label: "Vtrack",
                            active: !showdrivers,
                            onClick: () => setShowDriver(false),
                          },
                          {
                            label: "Driver",
                            active: showdrivers,
                            onClick: () => setShowDriver(true),
                          },
                        ].map((btn, i) => (
                          <button
                            key={i}
                            onClick={btn.onClick}
                            className={`px-2 py-1 rounded-md font-poppins text-xs font-medium transition-all duration-300 
        ${btn.active
                                ? "bg-green text-white shadow"
                                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                              }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>

                      
                        <LiveCars
                             carData={showdrivers ? Drivertracking : carData?.current}
                          clientSettings={clientSettings}
                          selectedVehicle={selectedVehicle}
                          setSelectedVehicle={setSelectedVehicle}
                          showAllVehicles={false}
                          setunselectVehicles={null}
                          unselectVehicles={null}
                        />
                      
                    </MapContainer>
                  </div>
                )}
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 px-2 sm:px-4 h-1/2">
            <div className="shadow-[0_5px_10px_0_rgba(0,0,0,0.3)]  rounded-lg  p-2 sm:p-4 bg-white"> {/* shadow-[0_5px_10px_0_rgba(0,0,0,0.3)] shadow-[0_0_10px_0_rgba(0,0,0,0.3)] */}
              {/* Top Bar - Search, Stats, Button */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 sm:gap-4 mb-4 items-center">
                {/* Search Input */}
                <div className="lg:col-span-4 sm:col-span-2">
                  <input
                    onChange={filterValueChange}
                    type="text"
                    name="search"
                    value={filterValue}
                    placeholder="Search..."
                    className="
            block w-full px-3 py-2 text-sm text-gray-800 bg-white border border-gray-300 
            rounded-lg shadow-sm placeholder-gray-500 focus:outline-none 
            focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200"
                  />
                </div>

                <div className="lg:col-span-4 sm:col-span-2 text-sm sm:text-md text-gray-700 font-medium ">

                </div>

                {/* Add Booking & Dispatch Selected Buttons */}
                {period !== "incomplete" && (
                  <div className="lg:col-span-4 sm:col-span-2 flex flex-col sm:flex-row justify-center lg:justify-end gap-2">
                    <button
                      onClick={handleDispatchSelected}
                      disabled={selectedBookingIds.length === 0}
                      className={`px-4 py-2 text-sm font-medium rounded-md text-white transition-all flex items-center gap-2 ${selectedBookingIds.length === 0
                        ? "bg-gray-400 cursor-not-allowed opacity-60"
                        : "bg-[#00B56C] hover:bg-[#028B4A]"
                        }`}
                    >
                      <CarOutlined style={{ fontSize: "18px" }} />
                      Dispatch ({selectedBookingIds.length})
                    </button>
                    <button
                      onClick={() => {
                        if (!vehicleList || vehicleList?.length === 0) {
                          toast.error("Must have at least one vehicle");
                          return;
                        }
                        if (!DriverData || DriverData.length === 0) {
                          toast.error("First add a driver");
                          return;
                        }
                        setModalOpen(true);

                        setFormData({
                          ...defaultFormData,
                          time: moment().tz(session.timezone).format("HH:mm"),
                          date: moment().tz(session.timezone).format("YYYY-MM-DD"),
                        });


                      }}
                      className="px-4 py-2 text-sm font-medium rounded-md bg-[#00B56C] text-white hover:bg-[#028B4A] transition-all flex items-center gap-2"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="20px"
                        height="20px"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        viewBox="0 0 24 24"
                      >
                        <path d="M12 5v14M5 12h14" />
                      </svg>
                      Add Booking
                    </button>
                  </div>
                )}
              </div>
              <div
                style={{ position: "relative" }}
                onClick={() => setMenuVisible(false)} // close menu when clicking outside
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
              >
                {/* Table */}
                <Table
                  columns={columns}
                  dataSource={bookings}
                  rowKey="_id"
                  className={`antd-responsive-table font-popins custom-table ${period === "Pre" || period === "incomplete"
                    ? "fixed-height-table-preBooking"
                    : "fixed-height-table"}
 cursor-default`}
                  size="middle"
                  bordered
                  pagination={false}
                  /*  rowClassName={(_, index) =>
                       index % 2 === 1 ? "bg-[oklch(96.8%_0.007_247.896)]" : "bg-white"
                     } */
                  rowClassName={(_, index) =>
                    `${"bg-white"
                    } hover:bg-[oklch(96.2%_0.044_156.743)] transition-colors duration-200`
                  }
                  onRow={(record) => ({
                    onContextMenu: (event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setUpdateBooking(record);
                      setCategory(record.category)
                      setMenuPosition({ x: event.clientX, y: event.clientY });
                      setMenuVisible(true);
                    },
                  })}
                />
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
              </div>
            </div>
          </div>
        </>
      )}

      {/* <div className="flex justify-between items-center px-4 py-2 mt-5 bg-[#00B56C]  shadow-sm">

  <div className="flex items-center gap-4">
        {[
          { key: "today", label: "Today's Bookings", count: metadata?.today },
          { key: "Allocated", label: "Pre Bookings", count: metadata?.pre },
          { key: "Recent", label: "Recent Bookings", count: metadata?.recent },
          { key: "Complete", label: "Completed", count: metadata?.complete },
      { key: "cancelled", label: "Cancelled", count: metadata?.cancel },
        ].map(({ key, label, count }) => (
          <button
            key={key}
            onClick={() => setPeriod(period === key ? "" : key)}
        className={`px-4 py-2 text-[15px] font-medium rounded-md flex items-center gap-2 transition-all duration-200 
        ${period === key
                ? "bg-white text-black shadow-md"
                : "bg-transparent text-white hover:bg-white/20"
              }`}
          >
            {label} ({count})
          </button>
        ))}
      </div>


  <div className="text-white font-semibold text-[15px] mr-8">
    Total Bookings: {bookings.length}
  </div>
</div> */}

      <div className="flex justify-between items-center px-4 py-2 mt-5 bg-[#00B56C] shadow-sm">
        {/* Left side: Filter buttons */}
        <div className="flex items-center gap-1">
          {[
            { key: "today", label: "Today's Bookings", count: metadata?.today },
            { key: "Pre", label: "Pre Bookings", count: metadata?.pre },
            { key: "Recent", label: "Recent Bookings", count: metadata?.recent },
            { key: "Complete", label: "Completed", count: metadata?.complete },
            { key: "cancelled", label: "Cancelled", count: metadata?.cancel },
            { key: "incomplete", label: "Incomplete Bookings", count: metadata?.incomplete },
          ].map(({ key, label, count }) => (
            <button
              key={key}
              onClick={() => {
                // setPeriod(period === key ? "" : key)
                setPeriod(key)
                setAdvSearch(false)
              }}
              className={`px-2 py-2 text-[15px] font-medium rounded-md flex items-center gap-2 transition-all duration-200 
          ${period === key
                  ? "bg-white text-black shadow-md"
                  : "bg-transparent text-white hover:bg-white/20"
                }`}
            >
              {label} ({count})
            </button>
          ))}

          {/* New AdvSearch button */}
          <button
            onClick={() => {
              setAdvSearch(!advSearch)
              setPeriod("")
            }
            }
            className={`px-4 py-2 text-[15px] font-medium rounded-md flex items-center gap-2 transition-all duration-200 
        ${advSearch
                ? "bg-white text-black shadow-md"
                : "bg-transparent text-white hover:bg-white/20"
              }`}
          >
            Advanced Search
          </button>


        </div>

        {/* Right side: Total bookings */}
        <div className="text-white font-semibold text-[15px] mr-8">
          Total Bookings: {bookings.length}
        </div>
      </div>



      {modalOpen && (
        <>
          {/* <div className="modal-overlay fixed inset-0 bg-black bg-opacity-50 z-[1000] flex items-center rounded-lg justify-center">
            <div className={`bg-white  rounded-lg w-[100rem] max-h-[38rem] min-h-[38rem] `}>
              <div className="flex items-center justify-between bg-green rounded-lg py-2 mb-2 rounded-sm">
                <h2 className="text-white font-semibold text-lg px-4">
                  {" "}
                 Add Booking
                </h2>
                <button
                  onClick={() => {
                    setModalOpen(false);
                    setFormData(defaultFormData);
                    setisEdit(false);
                    setAllowMultiBook(false)
                    setSelectedDays([])
                    setNumWeeks(1)
                    setStartDate(new Date())
                    setEndDate(addWeeks(new Date(), 1))
                  }}
                  aria-label="Close"
                >
                  <svg
                    className="h-5 w-5 text-white mr-2"
                    viewBox="0 0 24 24"
                    strokeWidth="2"
                    stroke="currentColor"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path stroke="none" d="M0 0h24v24H0z" />
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div> */}
          <CustomModal
            title="Add Booking"
            color="bg-green"
            onClose={() => {
              setModalOpen(false);
              setFormData(defaultFormData);
              setisEdit(false);
              setAllowMultiBook(false)
              setSelectedDays([])
              setNumWeeks(1)
              setStartDate(new Date())
              setEndDate(addWeeks(new Date(), 1))
            }}
            width="w-[100rem]"
            height=" max-h-[46rem] min-h-[46rem] "
          >

            <form onSubmit={handleSubmit}>
              <>
                <div className="flex ">


                  <div className="w-full pr-4 pb-0 w-[70rem] max-h-[70vh] min-h-[70vh] ">
                    <div className="grid md:grid-cols-12 gap-1 mb-4">
                      <div className="col-span-2">
                        <button
                          onClick={handleMultiBooking}
                          type="button"
                          className="bg-[#00B56C] text-white hover:bg-[#028B4A] px-4 py-2 rounded-lg flex items-center space-x-2  justify-center"
                        >
                          <input
                            type="checkbox"
                            checked={allowMultiBook}
                            readOnly
                            className="form-checkbox h-4 w-4 text-white accent-white"
                          />
                          <span>Multi Bookings</span>
                        </button>
                      </div>

                      <div className="col-span-2">
                        <button
                          onClick={() => {
                            if (copyBooking) {
                              setPasteButton(true)
                            }
                          }}
                          type="button"
                          className="bg-[#00B56C] text-white hover:bg-[#028B4A] px-4 py-2 rounded-lg flex items-center space-x-2  justify-center"
                        >

                          <span>Paste</span>
                        </button>
                      </div>
                    </div>
                    <div className="p-2 bg-gray-100 mb-2 rounded-lg">
                      {/* Row 1: Day selection with checkboxes  */}
                      <div className=" mb-4">




                        {/* Row 2: No. of Weeks, Start Date, End Date */}
                        <div className="grid grid-cols-1 md:grid-cols-7 gap-4  items-end">


                          {/* <div className="col-span-1">
                            <button
                              onClick={handleMultiBooking}
                              type="button"
                              className="bg-[#00B56C] text-white hover:bg-[#028B4A] px-2 py-2 rounded-lg flex items-center space-x-2  justify-center"
                            >
                              <input
                                type="checkbox"
                                checked={allowMultiBook}
                                readOnly
                                className="form-checkbox h-4 w-4 text-white accent-white"
                              />
                              <span>Multi Bookings</span>
                            </button>
                          </div> */}
                          <div className="flex flex-wrap items-center gap-4 col-span-4 mb-4">


                            <label className="flex items-center text-sm font-medium text-gray-700  gap-2">
                              <input
                                type="checkbox"
                                id="selectAllDays"
                                disabled={!allowMultiBook}
                                checked={selectedDays.length === daysOptions.length}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedDays([...daysOptions]);
                                    setAvailableDays([]);
                                  } else {
                                    setSelectedDays([]);
                                    setAvailableDays([...daysOptions]);
                                  }
                                }}
                                className="form-checkbox h-4 w-4 text-green-600"
                                style={{ accentColor: "green" }}
                              />
                              <span>Select All Days</span>

                            </label>
                            {daysOptions.map((day) => (
                              <div key={day.value} className="flex items-center">
                                <input
                                  type="checkbox"
                                  id={day.value}
                                  disabled={!allowMultiBook}
                                  checked={selectedDays.some(d => d.value === day.value)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedDays(prev => [...prev, day]);
                                      setAvailableDays(prev => prev.filter(d => d.value !== day.value));
                                    } else {
                                      setSelectedDays(prev => prev.filter(d => d.value !== day.value));
                                      setAvailableDays(prev => [...prev, day].sort((a, b) =>
                                        daysOptions.findIndex(d => d.value === a.value) - daysOptions.findIndex(d => d.value === b.value)
                                      ));
                                    }
                                  }}
                                  className="form-checkbox h-4 w-4 text-green-600"
                                  style={{ accentColor: "green" }}
                                />
                                <label htmlFor={day.value} className="ml-1 text-sm font-medium text-gray-700">
                                  {day.label}
                                </label>
                              </div>
                            ))}

                          </div>






                          {/* No. of Weeks */}
                          <div className="col-span-1">
                            <label className="block text-sm font-medium text-gray-700 mb-1">No. of Weeks</label>
                            <input
                              type="number"
                              min={1}
                              value={numWeeks}
                              onChange={(e) => {
                                setNumWeeks(Number(e.target.value));
                                setManualEndDate(false);
                              }}
                              className="w-full rounded border border-gray-300 p-2 text-sm"
                              disabled={!allowMultiBook}
                            />
                          </div>

                          {/* Start Date */}
                          <div className="col-span-1">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                            <DatePicker
                              selected={startDate}
                              onChange={(date) => {
                                setStartDate(date);
                                setManualEndDate(false);
                              }}
                              dateFormat="dd-MMM-yyyy"
                              disabled={!allowMultiBook}
                              className="w-full rounded border border-gray-300 p-2 text-sm"
                            />
                          </div>

                          {/* End Date */}
                          <div className="col-span-1">
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              End Date
                            </label>
                            <DatePicker
                              selected={endDate}
                              onChange={(date) => {
                                setEndDate(date);
                                setManualEndDate(true);
                              }}
                              dateFormat="dd-MMM-yyyy"
                              disabled={!allowMultiBook}
                              className="w-full rounded border border-gray-300 p-2 text-sm"
                              popperClassName="end-date-picker-popup" // 👈 unique popup class for this one
                              getPopupContainer={(trigger) => trigger.parentNode} // keep it inside modal
                            />
                          </div>








                        </div>

                      </div>


                    </div>




                    {/* First Row - Date/Time/Booking Type */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end mb-4">
                      {/* Pickup Date */}
                      {/* Pickup Date */}
                      {/*   {!allowMultiBook && ( */}
                      <div className="col-span-3">
                        <label
                          className={`block text-sm font-medium mb-1 ${allowMultiBook ? "text-gray-400" : "text-gray-700"
                            }`}
                        >
                          Pickup Date
                        </label>

                        <DatePicker
                          selected={formdata.date ? new Date(formdata.date) : null}
                          onChange={(date) => {
                            setFormData((prev) => ({
                              ...prev,
                              date: date ? date.toISOString().split("T")[0] : "",
                            }));
                          }}
                          dateFormat="yyyy-MM-dd"
                          minDate={new Date()}
                          disabled={allowMultiBook}

                          placeholderText="Select pickup date"
                          className={`w-[18rem] border rounded-md text-sm  px-3 h-9
      ${allowMultiBook
                              ? "bg-gray-100 text-gray-400 cursor-not-allowed border-black"
                              : "bg-white text-gray-700 border-black"
                            }`}
                          popperPlacement="bottom"
                        />
                      </div>


                      {/* )}  */}


                      {/* Pickup Time */}
                      <div className="col-span-3">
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
                          getPopupContainer={(trigger) => trigger.parentNode}
                          popupClassName="custom-timepicker-dropdown"
                          style={{
                            height: "35px",
                            border: "1px solid black",
                            borderRadius: "6px",
                            width: "100%",
                          }}
                        />

                      </div>


                      {/* Booking Type (smaller) */}
                      <div className="col-span-3">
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
                              (option) =>
                                option.value === formdata.bookingType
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
                          }}
                        />
                      </div>

                      <div className="col-span-3">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Category
                        </label>
                        <Select
                          onChange={(e) => setCategory(e?.value || null)}
                          value={
                            category
                              ? { value: category, label: category.charAt(0).toUpperCase() + category.slice(1) }
                              : null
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
                          }}
                        />
                      </div>

                      {/* <div className={`col-span-1`}> </div>  */}



                      {/*      <div className="col-span-2">
                        <button
                          onClick={handleMultiBooking}
                          type="button"
                          className="bg-[#00B56C] text-white hover:bg-[#028B4A] px-4 py-2 rounded-lg flex items-center space-x-2 w-full justify-center"
                        >
                          <input
                            type="checkbox"
                            checked={allowMultiBook}
                            readOnly
                            className="form-checkbox h-4 w-4 text-white accent-white"
                          />
                          <span>Multi Bookings</span>
                        </button>
                      </div> */}
                    </div>





                    {/* Second Row - Pickup/Destination */}

                    <div className="grid grid-cols-1 md:grid-cols-10 gap-3 mb-4">
                      {(category === "pickup" || category === "both") && (
                        <>
                          {/* Pickup Point */}

                          <div className="col-span-6">
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Pickup Point
                            </label>

                            <AddressAutocomplete
                              region={session?.timezone}
                              value={formdata.pickup}

                              onChange={(val) => {
                                
                                setFormData((prev) => ({
                                  ...prev,
                                  pickup: val
                                }))
                              }
                              }

                              onSelect={(place) => {
                                if (!place) {
                                  // ❌ Clear action (clicked the cross icon)
                                  setFormData((prev) => ({
                                    ...prev,
                                    pickup: ""
                                  }));
                                  setPickup(null);
                                  return;
                                }

                                // ✅ Selected a place
                                setFormData((prev) => ({
                                  ...prev,
                                  pickup: place.address
                                }));
                                setPickup(place);
                              }}
                              
                            />

                          </div>

                          {/* Pickup Notes */}
                          <div className="col-span-4">
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Pickup Notes
                            </label>
                            <input
                              type="text"
                              placeholder="Notes"
                              className="form-input w-full border rounded p-2 text-sm"
                              value={formdata.pickupNotes}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  pickupNotes: e.target.value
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
                              value={formdata.destination}

                              onChange={(val) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  destination: val
                                }))
                              }

                              onSelect={(place) => {
                                if (!place) {
                                  // ❌ User clicked the clear icon
                                  setFormData((prev) => ({
                                    ...prev,
                                    destination: ""
                                  }));
                                  setDestination(null);
                                  return;
                                }

                                // ✅ User selected a valid place
                                setFormData((prev) => ({
                                  ...prev,
                                  destination: place.address
                                }));
                                setDestination(place);
                              }}
                            />
                          </div>

                          {/* Destination Notes */}
                          <div className="col-span-4">
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Destination Notes
                            </label>
                            <input
                              type="text"
                              placeholder="Notes"
                              className="form-input w-full border rounded p-2 text-sm"
                              value={formdata.destinationNotes}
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

                    {/* Third Row - Destination/Destination Notes */}
                    {/* {["delivery", "destination"].includes(category) && (
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
                        
                        </div>
                      )} */}

                    {/* <p className="mb-1">Customer Details</p> */}
                    {/* Fourth Row - Name/Contact/Email */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4">

                      {/* Pick Driver */}
                      <div className="col-span-3">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Driver
                        </label>
                        <Select
                          onChange={handleInputChangeDriver}
                          options={driverOptions}
                          value={
                            driverOptions.find(
                              (i) => i.value === formdata.driverId
                            ) || null
                          }
                          placeholder="Select driver"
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
                          }}
                        />
                      </div>
                      {/* Name */}
                      <div className="col-span-3">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Name
                        </label>
                        <input
                          type="text"
                          placeholder="Full name"
                          className="form-input w-full border rounded p-2 text-sm"
                          value={formdata.name}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              name: e.target.value,
                            }))
                          }

                        />
                      </div>

                      {/* Mobile */}
                      <div className="col-span-3">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Mobile
                        </label>
                        <input
                          type="text"
                          placeholder="Mobile"
                          className="form-input w-full border rounded p-2 text-sm"
                          value={formdata.contact}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              contact: e.target.value,
                            }))
                          }

                        />
                      </div>

                      {/* Email */}
                      <div className="col-span-3">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Email
                        </label>
                        <input
                          type="email"
                          placeholder="Email"
                          className="form-input w-full border rounded p-2 text-sm"
                          value={formdata.email}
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
                      {/* Pick Vehicle */}
                      <div className="col-span-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Vehicle
                        </label>
                        <Select
                          onChange={handleInputChangeVehicle}
                          options={options}
                          value={
                            vehicleList.find(
                              (i) => i._id === formdata.vehicleId
                            )
                              ? {
                                value: formdata.vehicleId,
                                label: vehicleList.find(
                                  (i) => i._id === formdata.vehicleId
                                )?.vehicleReg,
                              }
                              : null
                          }
                          placeholder="Select vehicle"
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
                          }}
                        />
                      </div>

                      {/* Pick Serive Type */}
                      <div className="col-span-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Service Type
                        </label>
                        <Select
                          onChange={handleInputChangeServiceType}
                          options={serviceOptions}
                          value={
                            serviceOptions.find(
                              (i) => i.value === formdata.serviceType
                            ) || null
                          }
                          placeholder="Select Service Type"
                          isClearable
                          isSearchable
                          menuPlacement="top"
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
                              maxHeight: serviceOptions.length > 5 ? "100px" : "auto",
                              overflowY: serviceOptions.length > 5 ? "auto" : "visible",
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
                          value={formdata.timer}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              timer: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                    {/* Fifth Row - Vehicle/Driver */}
                    {/*   <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                       
                      </div> */}

                    {/* Sixth Row - Special Request (full width) */}
                    {/*        <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Special Requirements
                        </label>
                        <textarea
                          placeholder="Add Special Requirement"
                          className="form-textarea w-full border rounded p-2 text-sm"
                          rows={3}
                          value={formdata.description}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              description: e.target.value,
                            }))
                          }
                        />
                      </div> */}

                    {/* Seventh Row - Journey Type and Confirmation Email */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4">

                      <div className="mb-4 col-span-5">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Special Requirements
                        </label>
                        <textarea
                          placeholder="Add Special Requirement"
                          className="form-textarea w-full border rounded p-2 text-sm"
                          rows={3}
                          value={formdata.description}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              description: e.target.value,
                            }))
                          }
                        />
                      </div>

                      <div className="flex items-center  col-span-7">
                        <label className="inline-flex items-center">
                          <input
                            type="checkbox"
                            className="form-checkbox h-4 w-4 text-green-600"
                            checked={formdata.confirmEmail === true}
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
                            /*  checked={formdata.signature === true} */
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
                            /*   checked={formdata.AllowImage === true} */
                            onChange={handleInputChangeAllowImage}
                            style={{ accentColor: "green" }}
                          />
                          <span className="ml-2 text-sm font-medium text-gray-700">
                            Upload Image
                          </span>
                        </label>
                      </div>

                      {/* <div className="flex justify-end col-span-2 my-auto">
                        <button
                          type="submit"
                          className="bg-[#00B56C] text-white hover:bg-[#028B4A] h-[44px] w-full text-lg  px-4 py-2  rounded-lg ml-2"
                        >
                          Save
                        </button>
                      </div> */}


                    </div>
                    {/*    <div className="flex items-center col-span-1">
                          
                        </div> */}



                    {/*  </div> */}
                  </div>
                  <div className="w-[30rem] h-[36rem]">
                    {typeof window !== "undefined" &&
                      mapcenter?.lat !== null && (
                        <div
                          className="relative bg-white border rounded-md border-black w-full
                                                max-h-[36rem] min-h-[36rem] h-[36rem]
                                                 "
                        >
                          <MapContainer // modalmap
                            center={mapcenter}
                            zoom={zoom}
                            style={{ height: "36rem", width: "100%" }}
                          >
                            {session?.livemapType === "Google" && (
                              <LayersControl position="bottomright">
                                <>
                                  <BaseLayer checked name="Google Map">
                                    <TileLayer
                                      url={`https://{s}.googleapis.com/maps/vt?lyrs=m&x={x}&y={y}&z={z}&key=AIzaSyBy7miP3sEBauim4z2eh5ufzcC8YItPyBo`}
                                      subdomains={[
                                        "mt0",
                                        "mt1",
                                        "mt2",
                                        "mt3",
                                      ]}
                                      attribution="Google Maps"
                                    />
                                  </BaseLayer>
                                  <BaseLayer name="Google Maps Street View">
                                    <TileLayer
                                      url={`https://{s}.googleapis.com/maps/vt?lyrs=s&x={x}&y={y}&z={z}&key=AIzaSyBy7miP3sEBauim4z2eh5ufzcC8YItPyBo`}
                                      subdomains={[
                                        "mt0",
                                        "mt1",
                                        "mt2",
                                        "mt3",
                                      ]}
                                      attribution="Street View"
                                    />
                                  </BaseLayer>
                                </>
                              </LayersControl>
                            )}
                            {session?.livemapType !== "Google" && (
                              <TileLayer
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                attribution='&copy; <a href="https://www.openstreetmap.org/copyright"></a>'
                              />
                            )}
                            <SetViewfly
                              coords={mapcenterToFly}
                              zoom={zoomToFly}
                            />

                            {pickupPoint?.lat && (
                              <Marker
                                position={[pickupPoint?.lat, pickupPoint?.lng]}
                                icon={
                                  new L.Icon({
                                    iconUrl:
                                      "https://img.icons8.com/fluent/48/000000/marker-a.png",
                                    iconAnchor: [22, 47],
                                    popupAnchor: [1, -34],
                                  })
                                }
                              />
                            )}
                            {destinationPoint?.lat && (
                              <Marker
                                position={[
                                  destinationPoint?.lat,
                                  destinationPoint?.lng,
                                ]}
                                icon={
                                  new L.Icon({
                                    iconUrl:
                                      "https://img.icons8.com/fluent/48/000000/marker-b.png",
                                    iconAnchor: [22, 47],
                                    popupAnchor: [1, -34],
                                  })
                                }
                              />
                            )}
                            {routeCoords?.length > 0 && (
                              <Polyline
                                pathOptions={{ color: "red", weight: 6 }}
                                positions={routeCoords}
                              />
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
                    {/* <div className="flex justify-end">
                  <button
                    type="submit"
                    className="bg-[#00B56C] mt-4 text-white px-8 py-2 rounded-lg ml-2"
                  >
                    {isEdit ? "Update" : "Save"}
                  </button>
                </div> */}
                    {/*  <div className="flex justify-end col-span-2 my-auto">
                        <button
                          type="submit"
                          className="bg-[#00B56C] text-white hover:bg-[#028B4A] h-[44px] w-full text-lg  px-4 py-2  rounded-lg ml-2"
                        >
                          Save
                        </button>
                      </div> */}

                    <div className="grid md:grid-cols-6 gap-3 mt-6 mx-4">
                      <div className="md:col-span-6 flex justify-end">
                        <button
                          type="submit"
                          className="bg-[#00B56C] text-white hover:bg-[#028B4A] h-[44px] w-full md:w-auto text-[16px] px-6 py-2 rounded-lg shadow-[0_0_5px_0_rgba(0,0,0,0.3)]"
                        >
                            <FontAwesomeIcon  icon={faSave} style={{  fontSize: "16px" }} />
                          Save
                        </button>
                      </div>
                    </div>



                  </div>

                </div>
              </>
              {/*   <div className="flex justify-end">
                  <button
                    type="submit"
                    className="bg-[#00B56C] text-white px-8 py-2 rounded-lg ml-2"
                  >
                    {isEdit ? "Update" : "Save"}
                  </button>
                </div> */}
            </form>
            {/*  </div>
          </div> */}
          </CustomModal>
        </>
      )}


      {editModal && (
        <>
          {/*   <div className="modal-overlay fixed inset-0 bg-black bg-opacity-50 z-[1000] flex items-center rounded-lg justify-center">
            <div className={`bg-white  rounded-lg w-[100rem] max-h-[32rem] min-h-[32rem] `}> */}
          <CustomModal
            title="View Job Details"
            color="bg-green"
            onClose={() => {
              setEditModal(false);
              setFormData(defaultFormData);
              setisEdit(false);
              setAllowMultiBook(false)
            }}
            width="w-[80rem]"
            height="max-h-[42rem] min-h-[42rem]"
          >
            {/*    <div className="flex items-center justify-between bg-green rounded-lg py-2 mb-2 rounded-sm"> 
                <h2 className="text-white font-semibold text-lg px-4">
                
                  {" "}
                 View Booking
                </h2>
                <button
                  onClick={() => {
                    setEditModal(false);
                    setFormData(defaultFormData);
                    setisEdit(false);
                    setAllowMultiBook(false)
              
                  }}
                  aria-label="Close"
                >
                  <svg
                    className="h-5 w-5 text-white mr-2"
                    viewBox="0 0 24 24"
                    strokeWidth="2"
                    stroke="currentColor"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path stroke="none" d="M0 0h24v24H0z" />
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div> */}

            <form onSubmit={handleSubmit}>
              <>
                <div className="flex ">


                  <div className="w-full px-4 pb-0 w-[70rem] max-h-[70vh] min-h-[70vh] ">
                    {formdata?.refNo && (
                      <label
                        className={`block text-xs mb-2 inline-flex items-center rounded-md p-1 border border-[#00B56C] border-opacity-20  text-[#00B56C]  text-xs font-semibold bg-[#00B56C] bg-opacity-10    "
           `}
                      >
                        {formdata?.refNo}
                      </label>
                    )}
                    {/* First Row - Date/Time/Booking Type */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end mb-4">
                      {/* Pickup Date */}
                      {/* Pickup Date */}
                      {/*   {!allowMultiBook && ( */}
                      <div className="col-span-1 w-full">
                        <label
                          className={`block text-sm font-medium mb-1 text-gray-700`}
                        >
                          Pickup Date
                        </label>

                        <DatePicker
                          selected={formdata?.date ? new Date(formdata?.date) : null}
                          onChange={(date) => {
                            setFormData((prev) => ({
                              ...prev,
                              date: date ? date.toISOString().split("T")[0] : "",
                            }));
                             setupdatedFormData((prev) => ({
                              ...prev,
                          date: date ? date.toISOString().split("T")[0] : "",
                            }))
                          }}
                          dateFormat="yyyy-MM-dd"
                          minDate={new Date()}

                          placeholderText="Select pickup date"
                          className={`w-[100%] border rounded-md text-sm px-3 h-9 bg-white text-gray-700 border-black`}
                          popperPlacement="bottom"
                        />
                      </div>


                      {/* )}  */}


                      {/* Pickup Time */}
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
                             setupdatedFormData((prev) => ({
                              ...prev,
                          time: timeString,
                            }))
                          }}
                          minuteStep={1}
                          className="w-full rounded-md shadow-sm"
                          placeholder="Select time"
                          getPopupContainer={(trigger) => trigger.parentNode}
                          popupClassName="custom-timepicker-dropdown"
                          style={{
                            height: "35px",
                            border: "1px solid black",
                            borderRadius: "6px",
                            width: "100%",
                          }}
                        />


                        {/* <TimePicker defaultValue={dayjs('12:08',  'HH:mm')} format='HH:mm' /> */}

                      </div>


                      {/* Booking Type (smaller) */}
                      <div className="col-span-1">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Booking Type
                        </label>
                        <Select
                          onChange={(e) =>{
                            e &&
                            setFormData((prev) => ({
                              ...prev,
                              bookingType: e.value,
                            }))
                             setupdatedFormData((prev) => ({
                              ...prev,
                               bookingType: e?.value,
                            }))}
                          }
                          value={
                            bookingTypeOptions.find(
                              (option) =>
                                option.value === formdata?.bookingType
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
                          }}
                        />
                      </div>

                      <div className="col-span-1">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Category
                        </label>
                        <Select
                          onChange={(e) => {
                            setCategory(e?.value || null) 
                            setFormData((prev) => ({
                              ...prev,
                              category: e?.value
                            }))
                           setupdatedFormData((prev) => ({
                              ...prev,
                              category: e?.value
                            }))
                          }}
                          value={
                            category ? { value: formdata?.category, label: formdata?.category?.charAt(0).toUpperCase() + formdata?.category?.slice(1) } : null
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
                          }}
                        />
                      </div>

                      {/*  <div className={`col-span-1`}> </div>  */}




                    </div>





                    {/* Second Row - Pickup/Destination */}

                    <div className="grid grid-cols-1 md:grid-cols-10 gap-3 mb-4">
                      {(category === "pickup" || category === "both") && (
                        <>
                          {/* Pickup Point */}
                          <div className="col-span-6">
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Pickup Point
                            </label>
                            <AddressAutocomplete
                              region={session?.timezone}

                              onSelect={(e) => {
                                // When clicking the clear icon OR emptying the field
                                if (!e) {
                                  setFormData(prev => ({
                                    ...prev,
                                    pickup: ""
                                  }));
                                  setupdatedFormData((prev) => ({
                              ...prev,
                               pickup: ""
                            }))
                                  setPickup(null);
                                  return;
                                }

                                // When selecting a real place
                                setFormData(prev => ({
                                  ...prev,
                                  pickup: e.address
                                }));
                                  setupdatedFormData((prev) => ({
                              ...prev,
                               pickup: e.address
                            }))
                                setPickup(e);
                              }}

                              value={formdata.pickup}
                              onChange={(val) =>{
                                setFormData((prev) => ({ ...prev, pickup: val }))
                                setupdatedFormData((prev) => ({
                              ...prev,
                                pickup: val
                            }))}
                              }
                            />
                          </div>

                          {/* Pickup Notes */}
                          <div className="col-span-4">
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Pickup Notes
                            </label>
                            <input
                              type="text"
                              placeholder="Notes"
                              className="form-input w-full border rounded p-2 text-sm"
                              value={formdata?.pickupNotes}
                              onChange={(e) =>{
                                setFormData((prev) => ({
                                  ...prev,
                                  pickupNotes: e.target.value,
                                }))
                                setupdatedFormData((prev) => ({
                              ...prev,
                               pickupNotes: e.target.value,
                            }))
}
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

                              onSelect={(e) => {
                                if (!e) {
                                  setFormData(prev => ({
                                    ...prev,
                                    destination: ""
                                  }));
                                  setupdatedFormData((prev) => ({
                              ...prev,
                       destination: ""
                            }))
                                  setDestination(null);
                                  return;
                                }

                                setFormData(prev => ({
                                  ...prev,
                                  destination: e.address
                                }));
                                 setupdatedFormData((prev) => ({
                              ...prev,
                           destination: e.address
                            }))
                                setDestination(e);
                              }}

                              value={formdata.destination}
                              onChange={(val) =>{
                                setFormData((prev) => ({
                                  ...prev,
                                  destination: val,
                                }))
                                 setupdatedFormData((prev) => ({
                              ...prev,
                              destination: val,
                            }))}
                              }
                            />
                          </div>

                          {/* Destination Notes */}
                          <div className="col-span-4">
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Destination Notes
                            </label>
                            <input
                              type="text"
                              placeholder="Notes"
                              className="form-input w-full border rounded p-2 text-sm"
                              value={formdata?.destinationNotes}
                              onChange={(e) =>{
                                setFormData((prev) => ({
                                  ...prev,
                                  destinationNotes: e.target.value,
                                }))
                                 setupdatedFormData((prev) => ({
                              ...prev,
                              destinationNotes: e.target.value,
                            }))}
                                
                              }
                            />
                          </div>
                        </>
                      )}

                    </div>

                    {/* Third Row - Destination/Destination Notes */}
                    {/* {["delivery", "destination"].includes(category) && (
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
                        
                        </div>
                      )} */}

                    {/* <p className="mb-1">Customer Details</p> */}
                    {/* Fourth Row - Name/Contact/Email */}
                    <div className="grid grid-cols-1 md:grid-cols-10 gap-3 mb-4">
                      {/* Pick Driver */}
                      <div className="col-span-4" >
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
                          }}
                        />
                      </div>

                      {/* Name */}
                      <div className="col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Name
                        </label>
                        <input
                          type="text"
                          placeholder="Full name"
                          className="form-input w-full border rounded p-2 text-sm"
                          value={formdata?.name}
                          onChange={(e) =>{
                            setFormData((prev) => ({
                              ...prev,
                              name: e.target.value,
                            }))
                             setupdatedFormData((prev) => ({
                              ...prev,
                              name: e.target.value,
                            }))
                          }
                          }

                        />
                      </div>

                      {/* Mobile */}
                      <div className="col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Mobile
                        </label>
                        <input
                          type="text"
                          placeholder="Mobile"
                          className="form-input w-full border rounded p-2 text-sm"
                          value={formdata?.contact}
                          onChange={(e) =>{
                            setFormData((prev) => ({
                              ...prev,
                              contact: e.target.value,
                            }))
                             setupdatedFormData((prev) => ({
                              ...prev,
                              contact: e.target.value,
                            }))
                            }
                          }

                        />
                      </div>

                      {/* Email */}
                      <div className="col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Email
                        </label>
                        <input
                          type="email"
                          placeholder="Email"
                          className="form-input w-full border rounded p-2 text-sm"
                          value={formdata?.email}
                          onChange={(e) =>{
                            setFormData((prev) => ({
                              ...prev,
                              email: e.target.value,
                            }))
                             setupdatedFormData((prev) => ({
                              ...prev,
                              email: e.target.value,
                            }))
                            }
                          }
                        />
                      </div>




                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-10 gap-3 mb-4">
                      {/* Pick Vehicle */}
                      <div className="col-span-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Vehicle
                        </label>
                        <Select
                          onChange={handleInputChangeVehicle}
                          options={options}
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
                          }}
                        />
                      </div>

                      {/* Pick Serive Type */}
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
                          menuPlacement="top"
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
                              maxHeight: serviceOptions.length > 5 ? "100px" : "auto",
                              overflowY: serviceOptions.length > 5 ? "auto" : "visible",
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
                          onChange={(e) =>{
                            setFormData((prev) => ({
                              ...prev,
                              timer: e.target.value,
                            }))
                             setupdatedFormData((prev) => ({
                              ...prev,
                              timer: e.target.value,
                            }))}
                          }
                        />
                      </div>

                    </div>

                    {/* Fifth Row - Vehicle/Driver */}
                    {/*   <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                       
                      </div> */}

                    {/* Sixth Row - Special Request (full width) */}
                    {/*     <div className="mb-4">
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
                      </div> */}

                    {/* Seventh Row - Journey Type and Confirmation Email */}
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
                          onChange={(e) =>{
                            setFormData((prev) => ({
                              ...prev,
                              description: e.target.value,
                            }))
                             setupdatedFormData((prev) => ({
                              ...prev,
                              description: e.target.value,
                            }))}
                          }
                        />
                      </div>



                      {/*    <div className="flex items-center col-span-1">
                          
                        </div> */}
                      {/* <div className="grid grid-cols-1 md:grid-cols-6 gap-3 "> */}
                      <div className="flex items-center  col-span-5">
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
                      {/* <div className="flex justify-end col-span-2">
                  <button
                    type="submit"
                    className="bg-[#00B56C] mt-4 text-lg text-white px-4 py-2 w-[50%] rounded-lg ml-2"
                  >
                    Update
                  </button>
                </div>  */}
                      {/*  <div className="flex justify-end col-span-1">
                  <button
                    type="submit"
                    className="bg-[#00B56C] text-white hover:bg-[#028B4A] mt-4 text-lg  px-4 py-2 w-[50%] rounded-lg ml-2"
                  >
                 Update
                  </button>
                </div>  */}

                      {/* <div className="flex justify-end col-span-1 my-auto">
                  <button
                    type="submit"
                    className="bg-[#00B56C] text-white hover:bg-[#028B4A] h-[44px] w-full text-sm  px-4 py-2  rounded-lg ml-2"
                  >
                    Update
                  </button>
                </div>  */}
                      {/* </div> */}
                    </div>
                    {/*              <div className="grid grid-cols-1 md:grid-cols-1 gap-3 ">
<div className="flex justify-end col-span-1">
                  <button
                    type="submit"
                    className="bg-[#00B56C] mt-4 text-lg text-white px-4 py-1 w-[50%] rounded-lg ml-2"
                  >
                    Update
                  </button>
                </div> 
                 </div> */}
                    {/*                <div className="flex justify-end col-span-1">
 <div className=" col-span-1 my-auto">
                  <button
                    type="submit"
                    className="bg-[#00B56C] text-white hover:bg-[#028B4A] h-[44px] w-full text-sm  px-4 py-2  rounded-lg ml-2 shadow-[0_0_5px_0_rgba(0,0,0,0.3)]"
                  
                  >
                    Update
                  </button>
                </div> 
               </div> */}


                    {/*   </div> */}
                  </div>
                  <div className="w-[30rem] h-[33rem]">
                    {typeof window !== "undefined" &&
                      mapcenter?.lat !== null && (
                        <div
                          className="relative bg-white border rounded-md border-black w-full
                                                max-h-[33rem] min-h-[33rem] h-[33rem]
                                                 "
                        >
                          <MapContainer
                            center={mapcenter}
                            zoom={zoom}
                            style={{ height: "33rem", width: "100%" }}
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

                            {/*  <SetViewfly coords={mapcenterToFly} zoom={zoomToFly} /> */}
                            <FitRouteBounds />

                            {(routeCoords?.length > 0 || formdata?.coordinates?.length > 0) && (
                              <>
                                {/* Start Marker */}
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

                                {/* End Marker */}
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

                                {/* Polyline */}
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
                    {/* <div className="flex justify-end">
                  <button
                    type="submit"
                    className="bg-[#00B56C] mt-4 text-white px-8 py-2 rounded-lg ml-2"
                  >
                    {isEdit ? "Update" : "Save"}
                  </button>
                </div> */}
                    <div className="grid md:grid-cols-6 gap-3 mt-6 mx-4">
                      <div className=" col-span-3">
                        <div className=" col-span-1 my-auto">
                          <button
                             type="submit"
                            className="bg-[#00B56C] text-white hover:bg-[#028B4A] h-[44px] w-full text-[16px]  px-4 py-2  rounded-lg ml-2 shadow-[0_0_5px_0_rgba(0,0,0,0.3)]"
                          /*  className="px-4 py-1.5 text-sm  font-popins text-white rounded-md hover:bg-[#028B4A] transition-colors bg-[#00B56C] shadow-[0_0_5px_0_rgba(0,0,0,0.3)]" */
                          >
                             <FontAwesomeIcon  icon={faSave} style={{  fontSize: "16px" }} />
                            Update
                          </button>
                        </div>
                      </div>
                      <div className=" col-span-3">
                        <div className=" col-span-1 my-auto">
                          <button
                           type="button"
                            onClick={() => handleOpenModal(formdata._id)}
                            className="bg-[#00B56C] text-white hover:bg-[#028B4A] h-[44px] w-full text-[16px]  px-4 py-2  rounded-lg ml-2 shadow-[0_0_5px_0_rgba(0,0,0,0.3)]"
                          /*  className="px-4 py-1.5 text-sm  font-popins text-white rounded-md hover:bg-[#028B4A] transition-colors bg-[#00B56C] shadow-[0_0_5px_0_rgba(0,0,0,0.3)]" */
                          >
                             <FontAwesomeIcon  icon={faFileLines} style={{  fontSize: "16px" }} />
                            Job Info 
                          </button>
                        </div>
                      </div>

                    </div>
                  </div>
                </div>
              </>
              {/*   <div className="flex justify-end">
                  <button
                    type="submit"
                    className="bg-[#00B56C] text-white px-8 py-2 rounded-lg ml-2"
                  >
                    {isEdit ? "Update" : "Save"}
                  </button>
                </div> */}
            </form>
            {/*  </div>
          </div> */}
          </CustomModal>
        </>
      )}

       {/* {openModal && (
        <CustomModal
          title="Audit Trial Report"
          color="bg-[#00B56C]"
          width="w-[80vh]"
          height="h-[90vh]"
          onClose={() => setOpenModal(false)}
        >
          <iframe
            src={`data:application/pdf;base64,${pdfBase64}`}
            className="w-full h-[80vh] border"
          />
        </CustomModal>
      )} */}
    {/*   {openModal && (
     
          <iframe
            src={`data:application/pdf;base64,${pdfBase64}`}
            className="w-full h-full border"
          />
  
      )} */}

      {deleteModal && (
        <CustomModal
          title="Delete Booking"
          color="bg-red"
          onClose={() => {
            setDeleteModal(false);
            setId("");
          }}
          footer={
            <button
              onClick={() => {
                setDeleteModal(false);
                setId("");
                deleteBooking({ token: session?.accessToken, id }).then((resp) => {
                  if (resp?.success) toast.success(resp.message);
                  getBookings();
                });
              }}
              className="bg-red hover:bg-red text-white font-medium px-6 py-2 rounded-lg transition"
            >
              Yes, Delete
            </button>
          }
        >
          <p className="text-gray-700 text-base text-center">
            Are you sure you want to{" "}
            <span className="font-semibold text-red-600">delete</span> this booking?
          </p>
        </CustomModal>
      )}


      {dispatchModal && (
        <CustomModal
          title="Dispatch Booking"
          color="bg-green"
          onClose={() => {
            setDispatchModal(false);
            setUpdateBooking(null);
          }}
          width="w-[500px]"
          height="max-h-[13rem] min-h-[13rem]"
          footer={
            <button
              onClick={() => {
                updateBooking({
                  token: session?.accessToken,
                  payload: { id: bookingUpdate._id, driverId: bookingUpdate.driverId, status: "pendingAccept" },
                }).then((resp) => {
                  if (resp?.success) toast.success(resp.message);
                  setDispatchModal(false);
                  setUpdateBooking(null);
                  getBookings();
                });
              }}
              className="bg-[#00B56C] text-white px-6 py-2 rounded-lg "
            >
              Dispatch
            </button>
          }
        >
          <label className="block text-sm font-medium text-gray-700 mb-1">Select Driver</label>
          <Select
            onChange={(e) => {
              if (e?.value) {
                setUpdateBooking((prev) => ({ ...prev, driverId: e.value }));
              }
            }}
            options={driverOptions}
            value={driverOptions.find((i) => i.value === bookingUpdate.driverId) || null}
            placeholder="Select driver"
            isClearable
            isSearchable
            noOptionsMessage={() => "No options available"}
            className="text-sm"
            styles={{
              control: (provided) => ({ ...provided, minHeight: "36px" }),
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
        </CustomModal>
      )}


      {cancelModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center !z-[9999]">
          <div className="bg-white rounded-lg shadow-xl w-[400px]">
            {/* Header */}
            <div className="flex items-center justify-between bg-yellow px-4 py-2 rounded-t-lg">
              <h3 className="text-lg font-semibold text-white">
                Cancel Booking
              </h3>
              <button
                onClick={() => {
                  setCancelModal(false);
                  setUpdateBooking(null);
                }}
                aria-label="Close"
                className="text-white hover:text-gray-200"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  strokeWidth="2"
                  stroke="currentColor"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path stroke="none" d="M0 0h24v24H0z" />
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="p-6 text-center">
              <p className="text-gray-700 text-base">
                Are you sure you want to{" "}
                <span className="font-semibold text-yellow-600">cancel</span>{" "}
                this booking?
              </p>

              {/* Footer */}
              <div className="flex justify-center mt-6">
                <button
                  onClick={() => {
                    updateBooking({
                      token: session?.accessToken,
                      payload: {
                        id: bookingUpdate._id,
                        driverId: null,
                        status: "cancelled",
                      },
                    }).then((resp) => {
                      setCancelModal(false);
                      setUpdateBooking(null);
                      getBookings();
                      if (resp?.success) {
                        toast.success(resp.message);
                      }
                    });
                  }}
                  className="bg-yellow hover:bg-yellow text-white font-medium px-6 py-2 rounded-lg transition"
                >
                  Yes, Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {viewModal && (
        <CustomModal
          title="View Booking Details"
          color="bg-green"
          onClose={() => {
            setViewModal(false);
            setUpdateBooking(null);
          }}
          width="w-[100rem]"
          height="max-h-[50rem] min-h-[50rem]"
        >
          <div className="max-h-[80vh] overflow-y-auto ">
            <div className="flex">
              <div className="w-full pr-4 pb-0 w-[70rem] ">
                {bookingUpdate?.refNo && (
                  <label
                    className={`block text-xs mb-2 inline-flex items-center rounded-md p-1 border border-[#00B56C] border-opacity-20  text-[#00B56C]  text-xs font-semibold bg-[#00B56C] bg-opacity-10    "
           `}
                  >
                    {bookingUpdate?.refNo}
                  </label>
                )}
                {/* First Row - Date/Time/Booking Type */}
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end mb-4">
                  {/* Pickup Date */}
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pickup Date
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.date || "N/A"}
                    </div>
                  </div>

                  {/* Pickup Time */}
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pickup Time
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.time || "N/A"}
                    </div>
                  </div>

                  {/* Booking Type */}
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Booking Type
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.bookingType || "N/A"}
                    </div>
                  </div>

                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Category
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.category || "N/A"}
                    </div>
                  </div>

                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Multi Booking
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.multiBooking ? "Yes" : "No"}
                    </div>
                  </div>
                </div>

                {/* Second Row - Pickup/Destination */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
                  {/* Pickup Point */}
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pickup Point
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.pickup || "N/A"}
                    </div>
                  </div>

                  {/* Pickup Notes */}
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pickup Notes
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.pickupNotes || "N/A"}
                    </div>
                  </div>
                </div>

                {/* Third Row - Destination/Destination Notes */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
                  {/* Destination */}
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Destination
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.destination || "N/A"}
                    </div>
                  </div>

                  {/* Destination Notes */}
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Destination Notes
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.destinationNotes || "N/A"}
                    </div>
                  </div>
                </div>

                {/* Fourth Row - Name/Contact/Email */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                  {/* Name */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Name
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.name || "N/A"}
                    </div>
                  </div>

                  {/* Mobile */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Mobile
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.contact || "N/A"}
                    </div>
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Email
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.email || "N/A"}
                    </div>
                  </div>
                </div>

                {/* Fifth Row - Vehicle/Driver */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                  {/* Pick Driver */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Driver
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.driverId || "N/A"}
                    </div>
                  </div>

                  {/* Pick Vehicle */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Vehicle
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.vehicleReg || "N/A"}
                    </div>
                  </div>
                </div>

                {/* Sixth Row - Special Request (full width) */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Special Requirements
                  </label>
                  <div className="form-textarea w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none" style={{ minHeight: '80px' }}>
                    {bookingUpdate?.description || "N/A"}
                  </div>
                </div>

                {/* Seventh Row - Journey Type and Confirmation Email */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-2">
                  {/* Pick Service Type */}
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Service Type
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.serviceType || "N/A"}
                    </div>
                  </div>
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Timer (minutes)
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {bookingUpdate?.timer || "N/A"}
                    </div>
                  </div>

                  {/*   <div className="flex items-center col-span-1">
                     
                    </div> */}

                  <div className="flex items-center col-span-2">
                    <label className="inline-flex items-center">
                      <input
                        type="checkbox"
                        className="form-checkbox h-4 w-4 text-green-600"
                        checked={bookingUpdate?.confirmEmail === true}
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
                        checked={bookingUpdate?.Allowsignature === true}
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
                        checked={bookingUpdate?.AllowImage === true}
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
                {/*  {bookingUpdate?.status === "Complete" && (
                    <div className="mb-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      
                        {bookingUpdate?.image && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Booking Image
                            </label>
                            <div className="border rounded-lg p-3 bg-gray-50">
                          
                             
                              
                              <Image
                                src={bookingUpdate.image[0]}
                                alt="Booking Image"
                                width={400}
                                height={192}
                                className="w-full h-48 object-cover rounded-lg border"
                                unoptimized={true}                                
                              />
                              <div className="hidden text-center text-gray-500 py-8">
                                <p>Image not available</p>
                                <p className="text-xs mt-2">URL: {bookingUpdate.image[0]}</p>
                              </div>
                            </div>
                          </div>
                        )}

                       
                        {bookingUpdate?.signature && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Customer Signature
                            </label>
                            <div className="border rounded-lg p-3 bg-gray-50">
                             
                              <div className="mb-2 text-xs text-gray-600">
                                <p>Signature URL: {bookingUpdate.signature}</p>
                                <p>Signature Type: {typeof bookingUpdate.signature}</p>
                              </div>
                              
                              <Image
                                src={bookingUpdate.signature}
                                alt="Customer Signature"
                                width={400}
                                height={192}
                                className="w-full h-48 object-contain rounded-lg border bg-white"
                                unoptimized={true}                              
                              />
                              <div className="hidden text-center text-gray-500 py-8">
                                <p>Signature not available</p>
                                <p className="text-xs mt-2">URL: {bookingUpdate.signature}</p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )} */}
                {bookingUpdate?.status === "complete" && (
                  <>
                    {/* Attachment preview modal (Material UI like the camera module) */}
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
                              /*  borderRadius: "18px", */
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
                                style={attachmentImageStyles as React.CSSProperties}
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
                        {[...(Array.isArray(bookingUpdate?.image) ? bookingUpdate.image : bookingUpdate?.image ? [bookingUpdate.image] : [])
                          .map((url: string, i: number) => ({
                            label: `Booking Image ${i + 1}`,
                            url,
                          })),
                        ...(Array.isArray(bookingUpdate?.signature) ? bookingUpdate.signature : bookingUpdate?.signature ? [bookingUpdate.signature] : [])
                          .map((url: string, i: number) => ({
                            label: bookingUpdate.signature?.length > 1 ? `Signature ${i + 1}` : "Customer Signature",
                            url,
                          }))]
                          .map((attachment, idx) => (
                            <button
                              key={`${attachment.label}-${idx}`}
                              type="button"
                              onClick={() => {
                                setPreviewAsset(attachment);
                                setIsAssetModalOpen(true);
                              }}
                              className="inline-flex items-center gap-2 px-3 py-1.5 mt-4 rounded-md border border-[#00B56C] border-opacity-20  text-[#00B56C]  text-xs font-semibold bg-[#00B56C] bg-opacity-10    transition"
                            >
                              {/* <span className="w-1.5 h-1.5 rounded-full bg-[#00B56C] "></span> */}
                              {attachment.label}
                            </button>
                          ))}
                      </div>
                      {(!bookingUpdate?.image || bookingUpdate.image.length === 0) &&
                        (!bookingUpdate?.signature || (Array.isArray(bookingUpdate.signature) ? bookingUpdate.signature.length === 0 : false)) && (
                          <p className="mt-2 text-xs text-gray-500">No attachments available.</p>
                        )}
                    </div>
                  </>
                )}

              </div>
              <div className="w-[30rem] pb-2">
                {typeof window !== "undefined" &&
                  mapcenter?.lat !== null && (
                    <div
                      className="relative bg-white border rounded-md border-black w-full
                                                max-h-[41rem] min-h-[41rem] h-[41rem]
                                                 overflow-hidden"
                    >
                      <MapContainer // modalmap
                        center={mapcenter}
                        zoom={zoom}
                        style={{ height: "41rem", width: "100%" }}
                      >
                        {session?.livemapType === "Google" && (
                          <LayersControl position="bottomright">
                            <>
                              <BaseLayer checked name="Google Map">
                                <TileLayer
                                  url={`https://{s}.googleapis.com/maps/vt?lyrs=m&x={x}&y={y}&z={z}&key=AIzaSyBy7miP3sEBauim4z2eh5ufzcC8YItPyBo`}
                                  subdomains={[
                                    "mt0",
                                    "mt1",
                                    "mt2",
                                    "mt3",
                                  ]}
                                  attribution="Google Maps"
                                />
                              </BaseLayer>
                              <BaseLayer name="Google Maps Street View">
                                <TileLayer
                                  url={`https://{s}.googleapis.com/maps/vt?lyrs=s&x={x}&y={y}&z={z}&key=AIzaSyBy7miP3sEBauim4z2eh5ufzcC8YItPyBo`}
                                  subdomains={[
                                    "mt0",
                                    "mt1",
                                    "mt2",
                                    "mt3",
                                  ]}
                                  attribution="Street View"
                                />
                              </BaseLayer>
                            </>
                          </LayersControl>
                        )}
                        {session?.livemapType !== "Google" && (
                          <TileLayer
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright"></a>'
                          />
                        )}
                        <SetViewfly
                          coords={mapcenterToFly}
                          zoom={zoomToFly}
                        />

                        {bookingUpdate?.pickupPoint?.lat && (
                          <Marker
                            position={[bookingUpdate?.pickupPoint?.lat, bookingUpdate?.pickupPoint?.lng]}
                            icon={
                              new L.Icon({
                                iconUrl:
                                  "https://img.icons8.com/fluent/48/000000/marker-a.png",
                                iconAnchor: [22, 47],
                                popupAnchor: [1, -34],
                              })
                            }
                          />
                        )}
                        {bookingUpdate?.destinationPoint?.lat && (
                          <Marker
                            position={[
                              bookingUpdate?.destinationPoint?.lat,
                              bookingUpdate?.destinationPoint?.lng,
                            ]}
                            icon={
                              new L.Icon({
                                iconUrl:
                                  "https://img.icons8.com/fluent/48/000000/marker-b.png",
                                iconAnchor: [22, 47],
                                popupAnchor: [1, -34],
                              })
                            }
                          />
                        )}
                        {bookingUpdate?.coordinates?.length > 0 && (
                          <Polyline
                            pathOptions={{ color: "red", weight: 6 }}
                            positions={bookingUpdate?.coordinates}
                          />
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
                  <div className="grid grid-cols-4 mt-6 mx-4">
  <div className="col-span-4 flex justify-end">
    <button
      type="button"
      onClick={() => handleOpenModal(bookingUpdate._id)}
      className="bg-[#00B56C] text-white hover:bg-[#028B4A] h-[44px] w-[160px] text-[16px] px-4 py-2 rounded-lg shadow-[0_0_5px_0_rgba(0,0,0,0.3)]"
    >
       <FontAwesomeIcon  icon={faFileLines} style={{  fontSize: "16px" }} />
      Job Info
    </button>
  </div>
</div>

              </div>
            </div>
          </div>
          {/* </div> */}
        </CustomModal>
      )}

      {/*  {recoverModal && (
        <CustomModal
          title="Recover Driver"
          color="bg-green"
          onClose={() => {
            setRecoverModal(false);
            setRecoverDriver(null);
            setRecoverSelectedDriver(null);
            setRecoverSelectedVehicle(null);
          }}
          width="w-[500px]"
          height="max-h-[13rem] min-h-[13rem]"
          footer={
            <button
              onClick={async () => {
                if (!recoverSelectedDriver) {
                  toast.error("Select driver");
                  return;
                }

                const bookingId = recoverDriver?.bookingId || recoverDriver?._id;
                if (!bookingId) {
                  toast.error("Missing booking reference");
                  return;
                }

                try {
                  const resp = await RecoverBooking({
                    token: session?.accessToken as string,
                    payload: {
                      id: bookingId,
                      bookingId,
                      driverId: recoverSelectedDriver,
                    },
                  });

                  if (resp?.success) {
                    toast.success(resp?.message || "Recovered successfully");
                    setRecoverModal(false);
                    setRecoverDriver(null);
                    setRecoverSelectedDriver(null);
                    getBookings();
                    getdriverData();
                  } else {
                    toast.error(resp?.message || "Failed to recover");
                  }
                } catch (e) {
                  toast.error("Failed to recover");
                }
              }}
              className="bg-[#00B56C] text-white px-6 py-2 rounded-lg "
            >
              Update
            </button>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Driver</label>
              <Select
                options={driverOptions}
                onChange={(e:any) => setRecoverSelectedDriver(e?.value)}
                placeholder="Select driver"
                className="text-sm"
                isSearchable
                isClearable
                styles={{
                 menuList: (provided) => ({
            ...provided,
            maxHeight: driverOptions && driverOptions.length > 3 ? '110px' : 'auto',
            overflowY: driverOptions && driverOptions.length > 3 ? 'auto' : 'visible',
        }),
									}}
              />
            </div>
       
          </div>
        </CustomModal>
      )} */}

      <Toaster position="top-center" reverseOrder={false} />
    </div>
  );
}
// Export memoized component for better performance
export default memo(Bookings);
