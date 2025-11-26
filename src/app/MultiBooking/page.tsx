'use client'
import React, { useEffect, useState, useMemo, useCallback, memo } from "react";
import { useSession } from "next-auth/react";
import { Toaster, toast } from "react-hot-toast";
import { Table, Tooltip, Tag, Button, Input, Pagination, Dropdown, Checkbox } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEdit, faTrashAlt, faEye } from "@fortawesome/free-solid-svg-icons";
import moment from "moment";
import Select from "react-select";
import { getMultiBooking, updateMultiBooking, GetDriverDataByClientId, vehicleListByClientId, getAllVehicleByUserId } from "@/utils/API_CALLS";
import { DeviceAttach } from "@/types/vehiclelistreports";
import { pictureVideoDataOfVehicleT } from "@/types/videoType";
import CustomModal from "@/components/General/CustomModal";

import dayjs from "dayjs";
import { TimePicker } from 'antd';
import 'antd/dist/reset.css';

function MultiBookingPage() {
  const { data: session } = useSession();
  const [bookings, setBookings] = useState<any[]>([]);
  const [rawBookings, setRawBookings] = useState<any[]>([]);
  const [filteredBookings, setFilteredBookings] = useState<any[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<any[]>([]);
  const [selectedBookings, setSelectedBookings] = useState<any[]>([]);
  const [selectedDriver, setSelectedDriver] = useState<any>(null);
  const [driverOptions, setDriverOptions] = useState<any[]>([]);
  const [vehicleOptions, setVehicleOptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [menuVisible, setMenuVisible] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });
  const [selectedBooking, setSelectedBooking] = useState<any>(null);
 
  const [editModal, setEditModal] = useState(false);
  const [deleteModal, setDeleteModal] = useState(false);
  const [bookingToDelete, setBookingToDelete] = useState<any>(null);
  const [selectedChildBookings, setSelectedChildBookings] = useState<any[]>([]);
  const [changeAllChildren, setChangeAllChildren] = useState(true);
  const [editFormData, setEditFormData] = useState<any>({});
  const [originalFormData, setOriginalFormData] = useState<any>({});
    const [openHour, setOpenHour] = useState(false);
  const [openMinute, setOpenMinute] = useState(false);
  const pageSize = 10;
console.log("editFormData",editFormData);
  // Booking type options
  const bookingTypeOptions = useMemo(() => [
    { label: "Local", value: "local" },
    { label: "Web", value: "web" },
    { label: "On Call", value: "call" },
  ], []);

  // Category options
  const categoryOptions = useMemo(() => [
    { value: "delivery", label: "Delivery Only" },
    { value: "pickup", label: "Pickup Only" },
    { value: "roundtrip", label: "Round Trip" },
  ], []);

  // Menu items for right-click context menu
  const menuItems = [
    /* {
      key: "view",
      icon: <FontAwesomeIcon icon={faEye} style={{ color: "blue", fontSize: "18px" }} />,
      label: (
        <span style={{ fontWeight: "bold", fontSize: "16px", color: "blue" }}>
          View
        </span>
      ),
      onClick: () => {
        setViewModal(true);
        setMenuVisible(false);
      },
    }, */
    {
      key: "edit",
      icon: <FontAwesomeIcon icon={faEdit} style={{ color: "green", fontSize: "18px" }} />,
      label: (
        <span style={{ fontWeight: "bold", fontSize: "16px", color: "green" }}>
          Edit
        </span>
      ),
        onClick: () => {
          setEditModal(true);
          setMenuVisible(false);
          // Initialize form data with current booking data
          setEditFormData({ ...selectedBooking });
          setOriginalFormData({ ...selectedBooking });
          setSelectedChildBookings([]);
          setChangeAllChildren(true); // Reset to default state
        },
    },
   /*  {
      key: "delete",
      icon: <FontAwesomeIcon icon={faTrashAlt} style={{ color: "red", fontSize: "18px" }} />,
      label: (
        <span style={{ fontWeight: "bold", fontSize: "16px", color: "red" }}>
          Delete
        </span>
      ),
      onClick: () => {
        setBookingToDelete(selectedBooking);
        setDeleteModal(true);
        setMenuVisible(false);
      },
    }, */
  ];

  useEffect(() => {
    const handleClick = () => setMenuVisible(false);
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  // Memoize getMultiBookings function
  const getMultiBookings = useCallback(() => {
    if (!session?.accessToken || !session?.clientId) return;
    
    getMultiBooking({
      token: session.accessToken,
      query: { clientId: session.clientId },
    }).then((resp: any) => {
      if (resp?.success) {
        setRawBookings(resp.data);
        setBookings(resp.data);
        setFilteredBookings(resp.data);
      } else {
        toast.error(resp.message || "Failed to fetch multibookings");
      }
    });
  }, [session?.accessToken, session?.clientId]);

  // Memoize getdriverData function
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

    setDriverOptions(
      drivers.map((i) => ({
        label: `${i.driverfirstName || ""} ${i.driverMiddleName || ""} ${i.driverLastName || ""}`.trim(),
        value: i._id,
      }))
    );
  }, [session?.accessToken, session?.clientId]);

  // Get vehicle options
  const getVehicleOptions = useCallback(async () => {
    if (!session?.accessToken) return;
    
    try {
      let Data;
      if (session?.userRole == "Admin" || session?.userRole == "SuperAdmin") {
        Data = await vehicleListByClientId({
          token: session?.accessToken,
          clientId: session?.clientId,
        });
      } else {
        Data = await getAllVehicleByUserId({
          token: session?.accessToken,
          userId: session?.userId,
        });
      }
      setVehicleOptions(
        Data.data?.map((item: DeviceAttach) => ({
          value: item._id,
          label: item.vehicleReg,
        })) || []
      );
    } catch (error) {
      console.error("Error fetching vehicle list:", error);
    }
  }, [session?.accessToken, session?.clientId, session?.userId, session?.userRole]);

  useEffect(() => {
    getMultiBookings();
  }, [getMultiBookings]);

  useEffect(() => {
    getdriverData();
    getVehicleOptions();
  }, [getdriverData, getVehicleOptions]);

  // Memoize search handler
  const handleSearch = useCallback((value: string) => {
    setSearchText(value);
    
    if (!value.trim()) {
      setFilteredBookings(bookings);
      return;
    }

    const searchTerm = value.toLowerCase();
    const filtered = bookings.filter(booking => 
      (booking.pickup?.toLowerCase() || '').includes(searchTerm) ||
      (booking.destination?.toLowerCase() || '').includes(searchTerm) ||
      (booking.vehicleReg?.toLowerCase() || '').includes(searchTerm) ||
      (booking.driver?.toLowerCase() || '').includes(searchTerm) ||
      (booking.name?.toLowerCase() || '').includes(searchTerm) ||
      (booking.contact?.toLowerCase() || '').includes(searchTerm) ||
      (booking.email?.toLowerCase() || '').includes(searchTerm) ||
      (booking.description?.toLowerCase() || '').includes(searchTerm) ||
      (booking.datetime?.toLowerCase() || '').includes(searchTerm) ||
      (booking.status?.toLowerCase() || '').includes(searchTerm)
    );
    
    setFilteredBookings(filtered);
  }, [bookings]);

  // Memoize row selection handler
  const onSelectChange = useCallback((newSelectedRowKeys: any[], selectedRows: any[]) => {
    setSelectedRowKeys(newSelectedRowKeys);
    setSelectedBookings(selectedRows);
  }, []);

  // Memoize row selection config
  const rowSelection = useMemo(() => ({
    selectedRowKeys,
    onChange: onSelectChange,
    onSelectAll: (selected: boolean, selectedRows: any[], changeRows: any[]) => {
      if (selected) {
        setSelectedRowKeys(selectedRows.map(row => row._id));
        setSelectedBookings(selectedRows);
      } else {
        setSelectedRowKeys([]);
        setSelectedBookings([]);
      }
    },
  }), [selectedRowKeys, onSelectChange]);


  // Handle form field changes
  const handleFormFieldChange = useCallback((field: string, value: any) => {
    setEditFormData((prev: any) => ({
      ...prev,
      [field]: value
    }));
  }, []);

  // Handle child booking selection
  const handleChildBookingSelection = useCallback((bookingId: string, checked: boolean) => {
    if (checked) {
      setSelectedChildBookings(prev => [...prev, bookingId]);
      setChangeAllChildren(false); // If any checkbox is selected, set to false
    } else {
      setSelectedChildBookings(prev => prev.filter(id => id !== bookingId));
      // Check if no checkboxes are selected, then set changeAllChildren to true
      const remainingSelections = selectedChildBookings.filter(id => id !== bookingId);
      if (remainingSelections.length === 0) {
        setChangeAllChildren(true);
      }
    }
  }, [selectedChildBookings]);

  // Handle save changes
  const handleSaveChanges = useCallback(() => {
    // Find changed fields
    const changedFields: any = {};
    Object.keys(editFormData).forEach(key => {
      if (editFormData[key] !== originalFormData[key]) {
        changedFields[key] = editFormData[key];
      }
    });

    // Determine child booking IDs based on checkbox selection
    let childBookingIds: string[] = [];
    if (changeAllChildren) {
      // If no checkboxes selected, include all child booking IDs
      childBookingIds = selectedBooking?.childBookings?.map((child: any) => child._id) || [];
    } else {
      // If checkboxes selected, only include selected child booking IDs
      childBookingIds = selectedChildBookings;
    }

    // Create log object
    const logObject = {
      parentBookingId: selectedBooking?._id,
      changedFields,
      childBookingIds,
      changeAllChildren
    };
  const response =  updateMultiBooking({
      token: session?.accessToken,
      payload: logObject,
    });
    console.log("Save changes log:", logObject);
    
    // Here you would typically send the data to your API
    // For now, just show a success message
    toast.success("Changes saved successfully");
    setEditModal(false);
    setSelectedBooking(null);
    setSelectedChildBookings([]);
    setChangeAllChildren(true); // Reset to default state
     getMultiBookings();
      getdriverData();
    getVehicleOptions();
  }, [editFormData, originalFormData, selectedBooking, selectedChildBookings, changeAllChildren]);

  // Memoize columns configuration
  const columns = useMemo(() => [
    {
      title: "Pickup",
      dataIndex: "pickup",
      key: "pickup",
      width: 120,
      ellipsis: true,
      responsive: ['md'] as any,
      render: (text: string) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          <span className="text-sm">{text}</span>
        </Tooltip>
      ),
    },
    {
      title: "Destination",
      dataIndex: "destination",
      key: "destination",
      width: 120,
      ellipsis: true,
      responsive: ['md'] as any,
      render: (text: string) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          <span className="text-sm">{text}</span>
        </Tooltip>
      ),
    },
    {
      title: "Vehicle",
      dataIndex: "vehicleReg",
      key: "vehicleReg",
      width: 80,
      ellipsis: true,
      responsive: ['sm'] as any,
      render: (text: string) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          <span className="text-sm">{text}</span>
        </Tooltip>
      ),
    },
    {
      title: "Driver",
      dataIndex: "driver",
      key: "driver",
      width: 80,
      ellipsis: true,
      responsive: ['sm'] as any,
      render: (text: string) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          <span className="text-sm">{text}</span>
        </Tooltip>
      ),
    },
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
      width: 80,
      ellipsis: true,
      render: (text: string) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          <span className="text-sm">{text}</span>
        </Tooltip>
      ),
    },
    {
      title: "Contact",
      dataIndex: "contact",
      key: "contact",
      width: 100,
      ellipsis: true,
      responsive: ['lg'] as any,
      render: (text: string) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          <span className="text-sm">{text}</span>
        </Tooltip>
      ),
    },
    {
      title: "Email",
      dataIndex: "email",
      key: "email",
      width: 120,
      ellipsis: true,
      responsive: ['lg'] as any,
      render: (text: string) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          <span className="text-sm">{text}</span>
        </Tooltip>
      ),
    },
    {
      title: "Notes",
      dataIndex: "description",
      key: "description",
      width: 120,
      ellipsis: true,
      responsive: ['xl'] as any,
      render: (text: string) => (
        <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
          <span className="text-sm">{text}</span>
        </Tooltip>
      ),
    },
    {
      title: "Date Time",
      dataIndex: "datetime",
      key: "datetime",
      width: 120,
      responsive: ['md'] as any,
      render: (text: string) => <span className="text-sm">{text}</span>,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 80,
      render: (status: any, record: any) => {
        let color;
        switch (status) {
          case "pending":
            color = "processing";
            break;
          case "allocated":
            color = "blue";
            break;
          case "complete":
            color = "success";
            break;
          case "cancelled":
            color = "error";
            break;
          default:
            color = "default";
        }

        return <Tag color={color} className="text-xs">{status.toUpperCase()}</Tag>;
      },
    },
  ], []);

    const handleInputChangeConfirmEmail = useCallback((e: any) => {
      setEditFormData((prev) => ({ ...prev, confirmEmail: !prev.confirmEmail }));
    }, []);

    const handleInputChangesignature = useCallback((e: any) => {
      setEditFormData((prev) => ({ ...prev, Allowsignature: !prev.Allowsignature }));
    }, []);
    
    const handleInputChangeAllowImage = useCallback((e: any) => {
      setEditFormData((prev) => ({ ...prev, AllowImage: !prev.AllowImage }));
    }, []);

  return (
    <div className="bg-gray-50">
      <p className="bg-green px-2 sm:px-4 py-2 sm:py-1 border-t text-center text-lg sm:text-xl md:text-2xl text-white font-bold">
        Multi Bookings
      </p>

      {/* Main Content */}
      <div className="px-2 sm:px-4 md:px-5 py-2 sm:py-3 md:py-5 max-w-full">
        {/* Main Table with Search Bar in Border */}
        <div className="bg-white rounded-lg border border-black shadow-lg mb-5 overflow-hidden">
          {/* Search Bar Section - Inside the border */}
          <div className="bg-gray-50 px-4 py-3 border-black">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <Input
                  placeholder="Search multibookings..."
                  prefix={<SearchOutlined />}
                  value={searchText}
                  className="hover:border-[#00B56C] focus:border-[#00B56C] w-full sm:w-auto min-w-[200px]"
                  onChange={(e) => handleSearch(e.target.value)}
                  allowClear
                  onPressEnter={() => handleSearch(searchText)}
                  size="middle"
                />
                <div className="flex items-center gap-2 text-sm">
                  {searchText ? (
                    <span className="text-gray-600">
                      Showing {filteredBookings.length} of {bookings.length} records
                    </span>
                  ) : (
                    <span className="text-gray-600">
                      Total Multi Bookings: {bookings.length}
                    </span>
                  )}
                </div>
              </div>
              
            {/*   <div>
                <Button
                  onClick={() => {
                    const allKeys = filteredBookings.map(booking => booking._id);
                    setSelectedRowKeys(allKeys);
                    setSelectedBookings(filteredBookings);
                  }}
                  disabled={filteredBookings.length === 0}
                  className="bg-[#00B56C] text-white hover:!border-[#00B56C] text-xs font-medium sm:text-sm"
                  style={{ borderColor: '#00B56C', height: '40px', minWidth: '100px', padding: '0 20px' }}
                  size="middle"
                >
                  Select All
                </Button>
                <Button 
                  onClick={() => {
                    setSelectedRowKeys([]);
                    setSelectedBookings([]);
                    setSelectedDriver(null);
                  }}
                  className="bg-[#00B56C] text-white hover:!border-[#00B56C] text-xs font-medium sm:text-sm ml-4"
                  style={{ borderColor: '#00B56C', height: '40px', minWidth: '100px' }}
                  size="middle"
                >
                  Clear Selection
                </Button>
              </div> */}
            </div>
          </div>

          {/* Table Section */}
          <div className="p-0 ml-4" style={{ minHeight: '300px' }}>
            <div 
              style={{ position: "relative" }} 
              onClick={() => setMenuVisible(false)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              <Table
                rowKey="_id"
                columns={columns}
                dataSource={filteredBookings}
                pagination={{ 
                  pageSize: 10,
                  showSizeChanger: true,
                  pageSizeOptions: ['10', '20', '50', '100'],
                  showTotal: (total, range) => 
                    `Showing ${range[0]}-${range[1]} of ${total} items${searchText ? ' (filtered)' : ''}`,
                  size: "default",
                  responsive: true,
                  position: ['bottomCenter'],
                  className: "custom-pagination"
                }}
                // rowSelection={rowSelection}
                scroll={{ x: 800 }}
                style={{ 
                  border: 'none',
                  minHeight: '300px'
                }}
                className="custom-table cursor-default"
                size="middle"
                rowClassName={(_, index) =>
                  index % 2 === 1 ? "bg-gray-50" : "bg-white"
                }
                locale={{
                  emptyText: searchText ? 'No multibookings match your search' : 'No multibookings available'
                }}
                onRow={(record) => ({
                  onContextMenu: (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setSelectedBooking(record);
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

     
      </div>

      {/* Edit Modal */}
      {editModal && (
        <CustomModal
          title="Edit Multi Booking"
          color="bg-green"
          onClose={() => {
            setEditModal(false);
            setSelectedBooking(null);
            setSelectedChildBookings([]);
            setChangeAllChildren(true); // Reset to default state
          }}
          width="w-[95vw] max-w-[1400px]"
           height=" max-h-[52rem] min-h-[52rem] "
          /* footer={
            <button 
              onClick={handleSaveChanges} 
              className="bg-green hover:bg-green border-green hover:border-green text-white px-6 py-2  rounded"
            >
              Save
            </button>
          } */
        >
          <div className="max-h-[80vh] ">
            {selectedBooking && (
              <div className="space-y-2">
                {/* Multi Booking Details */}
                <div className="bg-gray-50 p-3 b-3 rounded-lg ">
                  <h3 className="text-lg font-semibold mb-3 ">Multi Booking Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Pickup</label>
                      <input
                        type="text"
                        className="w-full p-2 border rounded text-sm"
                        value={editFormData.pickup || ""}
                        onChange={(e) => handleFormFieldChange('pickup', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Destination</label>
                      <input
                        type="text"
                        className="w-full p-2 border rounded text-sm"
                        value={editFormData.destination || ""}
                        onChange={(e) => handleFormFieldChange('destination', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                      <input
                        type="text"
                        className="w-full p-2 border rounded text-sm"
                        value={editFormData.name || ""}
                        onChange={(e) => handleFormFieldChange('name', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Contact</label>
                      <input
                        type="text"
                        className="w-full p-2 border rounded text-sm"
                        value={editFormData.contact || ""}
                        onChange={(e) => handleFormFieldChange('contact', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                      <input
                        type="email"
                        className="w-full p-2 border rounded text-sm"
                        value={editFormData.email || ""}
                        onChange={(e) => handleFormFieldChange('email', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                      <input
                        type="date"
                        className="w-full p-2 border rounded text-sm"
                        value={editFormData.date || ""}
                        onChange={(e) => handleFormFieldChange('date', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className=" text-sm font-medium text-gray-700 mb-1">Time</label>
              
                

  <TimePicker
  format="HH:mm"
  value={editFormData?.time ? dayjs(editFormData?.time, "HH:mm") : null}
  onChange={(time, timeString) => {
    setEditFormData((prev) => ({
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
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Booking Type</label>
                      <Select
                        value={bookingTypeOptions.find(option => option.value === editFormData.bookingType) || null}
                        onChange={(e) => handleFormFieldChange('bookingType', e?.value)}
                        options={bookingTypeOptions}
                        placeholder="Select booking type"
                        className="text-sm"
                        styles={{
                          control: (provided) => ({
                            ...provided,
                            minHeight: "36px",
                            fontSize: "14px",
                            borderColor: '#e5e7eb'
                          }),
                          option: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isSelected ? '#00B56C' : state.isFocused ? '#d1fae5' : 'white',
                            color: state.isSelected ? 'white' : 'black'
                          }),
                          menu: (provided) => ({
                            ...provided,
                            zIndex: 9999
                          })
                        }}
                      />
                    </div>
                  
                    
                    <div className="md:col-span-2 lg:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                      <textarea
                        className="w-full p-2 border rounded text-sm min-h-[80px]"
                        value={editFormData.description || ""}
                        onChange={(e) => handleFormFieldChange('description', e.target.value)}
                        placeholder="Enter description"
                      />
                      
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Driver</label>
                      <Select
                        value={driverOptions.find(option => option.value === editFormData.driverId) || null}
                        onChange={(e) => handleFormFieldChange('driverId', e?.value)}
                        options={driverOptions}
                        placeholder="Select driver"
                        isClearable
                        isSearchable
                        className="text-sm"
                        styles={{
                          control: (provided) => ({
                            ...provided,
                            minHeight: "36px",
                            fontSize: "14px",
                            borderColor: '#e5e7eb'
                          }),
                          option: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isSelected ? '#10b981' : state.isFocused ? '#d1fae5' : 'white',
                            color: state.isSelected ? 'white' : 'black'
                          }),
                          menu: (provided) => ({
                            ...provided,
                            zIndex: 9999
                          })
                        }}
                      />
                    </div>
  <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                      <Select
                        value={categoryOptions.find(option => option.value === editFormData.category) || null}
                        onChange={(e) => handleFormFieldChange('category', e?.value)}
                        options={categoryOptions}
                        placeholder="Select category"
                        className="text-sm"
                        styles={{
                          control: (provided) => ({
                            ...provided,
                            minHeight: "36px",
                            fontSize: "14px",
                            borderColor: '#e5e7eb'
                          }),
                          option: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isSelected ? '#00B56C' : state.isFocused ? '#d1fae5' : 'white',
                            color: state.isSelected ? 'white' : 'black'
                          }),
                          menu: (provided) => ({
                            ...provided,
                            zIndex: 9999
                          })
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Vehicle</label>
                      <Select
                        value={vehicleOptions.find(option => option.value === editFormData.vehicleId) || null}
                        onChange={(e) => handleFormFieldChange('vehicleId', e?.value)}
                        options={vehicleOptions}
                        placeholder="Select vehicle"
                        isClearable
                        isSearchable
                        className="text-sm"
                        styles={{
                          control: (provided) => ({
                            ...provided,
                            minHeight: "36px",
                            fontSize: "14px",
                            borderColor: '#e5e7eb'
                          }),
                          option: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isSelected ? '#10b981' : state.isFocused ? '#d1fae5' : 'white',
                            color: state.isSelected ? 'white' : 'black'
                          }),
                          menu: (provided) => ({
                            ...provided,
                            zIndex: 9999
                          })
                        }}
                      />
                    </div>

                        <div className="flex items-center col-span-2  mt-2">
                    <label className="inline-flex items-center">
                      <input
                        type="checkbox"
                        className="form-checkbox h-4 w-4 text-green-600"
                        checked={editFormData?.confirmEmail === true}
                          onChange={handleInputChangeConfirmEmail}
                        style={{ accentColor: "green" }}
                      />
                      <span className="ml-2 text-sm font-medium text-gray-700">
                        Send confirmation email
                      </span>
                    </label>

                     <label className="inline-flex items-center">
                      <input
                        type="checkbox"
                        className="form-checkbox h-4 w-4 ml-3 text-green-600"
                        checked={editFormData?.Allowsignature === true}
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
                        checked={editFormData?.AllowImage === true}
                         onChange={handleInputChangeAllowImage}
                        style={{ accentColor: "green" }}
                      />
                      <span className="ml-2 text-sm font-medium text-gray-700">
                        Upload Image
                      </span>
                    </label>
  
                
                    
                  </div>
                   <div className="flex justify-end ">
                  <button
                    type="submit"
                       onClick={handleSaveChanges} 
                    className="bg-[#00B56C] text-white hover:bg-[#028B4A]  text-lg h-[45px]  w-[50%] rounded-lg ml-2"
                  >
                    Save 
                  </button>
                </div> 
                  </div>
                </div>

                {/* Child Bookings Table with Selection */}
                {selectedBooking.childBookings && selectedBooking.childBookings.length > 0 && (
                  <div className="bg-gray-50 p-3 rounded-lg shadow-[0_0_15px_0_rgba(0,0,0,0.3)]">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="text-lg font-semibold">Child Bookings ({selectedBooking.childBookings.length})</h3>
                   
                    </div>
                    <div className={selectedBooking.childBookings.length > 2 ? "max-h-[280px] min-h-[280px]  overflow-y-auto" : "h-[280px]"}>
                      <Table
                        dataSource={selectedBooking.childBookings}
                        rowKey="_id"
                        pagination={false}
                        scroll={{ x: 800 }}
                        className="cursor-default"
                        rowSelection={{
                          type: 'checkbox',
                          selectedRowKeys: selectedChildBookings,
                          onChange: (selectedRowKeys) => {
                            setSelectedChildBookings(selectedRowKeys);
                            // Update changeAllChildren based on selection
                            if (selectedRowKeys.length > 0) {
                              setChangeAllChildren(false);
                            } else {
                              setChangeAllChildren(true);
                            }
                          }
                        }}
                        columns={[
                        {
                          title: "Pickup",
                          dataIndex: "pickup",
                          key: "pickup",
                          width: 150,
                          ellipsis: true,
                          render: (text: string) => (
                            <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
                              <span className="text-sm">{text}</span>
                            </Tooltip>
                          ),
                        },
                        {
                          title: "Destination",
                          dataIndex: "destination",
                          key: "destination",
                          width: 150,
                          ellipsis: true,
                          render: (text: string) => (
                            <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
                              <span className="text-sm">{text}</span>
                            </Tooltip>
                          ),
                        },
                        {
                          title: "Name",
                          dataIndex: "name",
                          key: "name",
                          width: 120,
                          ellipsis: true,
                          render: (text: string) => (
                            <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
                              <span className="text-sm">{text}</span>
                            </Tooltip>
                          ),
                        },
                        {
                          title: "Contact",
                          dataIndex: "contact",
                          key: "contact",
                          width: 120,
                          ellipsis: true,
                          render: (text: string) => (
                            <Tooltip placement="topLeft" overlayClassName="cursor-default" title={text}>
                              <span className="text-sm">{text}</span>
                            </Tooltip>
                          ),
                        },
                        {
                          title: "Date Time",
                          dataIndex: "datetime",
                          key: "datetime",
                          width: 120,
                          render: (text: string) => <span className="text-sm">{text}</span>,
                        },
                        {
                          title: "Status",
                          dataIndex: "status",
                          key: "status",
                          width: 100,
                          render: (status: any) => {
                            let color;
                            switch (status) {
                              case "pending":
                                color = "processing";
                                break;
                              case "allocated":
                                color = "blue";
                                break;
                              case "complete":
                                color = "success";
                                break;
                              case "cancelled":
                                color = "error";
                                break;
                              default:
                                color = "default";
                            }
                            return <Tag color={color} className="text-xs">{status?.toUpperCase()}</Tag>;
                          },
                        },
                      ]}
                      />
                    </div>
                  </div>
                )}

                {/* No Child Bookings Message */}
                {(!selectedBooking.childBookings || selectedBooking.childBookings.length === 0) && (
                  <div className="bg-gray-50 p-4 rounded-lg text-center">
                    <p className="text-gray-500">No child bookings found for this multi booking.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </CustomModal>
      )}

  

      {/* Delete Confirmation Modal */}
  {/*     <CustomModal
        title="Delete Multi Booking"
        open={deleteModal}
        onCancel={() => {
          setDeleteModal(false);
          setBookingToDelete(null);
        }}
        onOk={() => {
          // Handle delete logic here
          toast.success("Multi booking deleted successfully");
          setDeleteModal(false);
          setBookingToDelete(null);
          getMultiBookings();
        }}
        okText="Delete"
        okButtonProps={{ danger: true }}
        cancelText="Cancel"
        width={400}
      >
        <p>Are you sure you want to delete this multi booking?</p>
      </CustomModal> */}

      <Toaster position="top-center" reverseOrder={false} />
    </div>
  );
}

export default memo(MultiBookingPage);
