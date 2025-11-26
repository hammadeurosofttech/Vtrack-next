'use client';

import { getBooking, GetDriverDataByClientId, updateBooking } from "@/utils/API_CALLS";
import moment from "moment";
import { useSession } from "next-auth/react";
import { useEffect, useState, useMemo, useCallback, memo } from "react";
import { Table, Button, Tooltip, Image, Tag, Input, Pagination, Dropdown } from 'antd';
import Select from "react-select";
import { SearchOutlined } from "@ant-design/icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEdit } from "@fortawesome/free-solid-svg-icons";
import dynamic from 'next/dynamic';
import CustomModal from "@/components/General/CustomModal";
import "./index.css";

function Dispatch() {
  const { data: session } = useSession();
  const [bookings, setBookings] = useState<any[]>([]);
  const [rawBookings, setRawBookings] = useState<any[]>([]);
  const [filteredBookings, setFilteredBookings] = useState<any[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<any[]>([]);
  const [selectedBookings, setSelectedBookings] = useState<any[]>([]);
  const [selectedDriver, setSelectedDriver] = useState<any>(null);
  const [driverOptions, setDriverOptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [menuVisible, setMenuVisible] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });
  const [selectedBooking, setSelectedBooking] = useState<any>(null);
  const [viewModal, setViewModal] = useState(false);
  
  const pageSize = 4;

  // Menu items for right-click context menu
  const menuItems = [
    {
      key: "view",
      icon: <FontAwesomeIcon icon={faEdit} style={{ color: "green", fontSize: "18px" }} />,
      label: (
        <span style={{ fontWeight: "bold", fontSize: "16px", color: "green" }}>
          View
        </span>
      ),
      onClick: () => {
        setViewModal(true);
        setMenuVisible(false);
      },
    },
  ];

  useEffect(() => {
    const handleClick = () => setMenuVisible(false);
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  // Memoize paginated data
  const paginatedData = useMemo(() => {
    return selectedBookings.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize
    );
  }, [selectedBookings, currentPage, pageSize]);

  // Memoize getBookings function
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
        
        setRawBookings(resp.data);
        
        const pendingBookings = resp.data.filter((i: any) => {
          return i.status.toString() === "pending" && i.driverId == null && i.driverId == undefined && (!i.multiBooking || (i.multiBooking && !i.parentId));
        });
        setBookings(pendingBookings);
        setFilteredBookings(pendingBookings);
      }
    });
  }, [session?.accessToken, session?.clientId, session?.timezone]);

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

  useEffect(() => {
    getBookings();
  }, [getBookings]);

  useEffect(() => {
    getdriverData();
  }, [getdriverData]);

  // Memoize search handler
  const handleSearch = useCallback((value: string) => {
    setSearchText(value);
    
    if (!value.trim()) {
      setFilteredBookings(bookings);
      return;
    }

    const searchTerm = value.toLowerCase();
    const filtered = bookings.filter(booking => 
      // Search across multiple fields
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

  // Memoize handleAllocated
  const handleAllocated = useCallback(async () => {
    if (!selectedDriver || selectedBookings.length === 0 || !session?.accessToken) {
      return;
    }

    setLoading(true);
    const dispatchId = Math.floor(100000 + Math.random() * 900000);

    try {
      const updatePromises = selectedBookings.map((booking) => 
        updateBooking({
          token: session.accessToken,
          payload: { 
            id: booking._id, 
            driverId: selectedDriver.value,
            status: "allocated",
            dispatchIds: dispatchId
          },
        })
      );

      await Promise.all(updatePromises);
      getBookings();
      setSelectedDriver(null);
      setSelectedRowKeys([]);
      setSelectedBookings([]);
    } catch (error) {
      console.error('Error allocating bookings:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedDriver, selectedBookings, session?.accessToken, getBookings]);

  // Memoize handleDispatch
  const handleDispatch = useCallback(async () => {
    if (!selectedDriver || selectedBookings.length === 0 || !session?.accessToken) {
      return;
    }

    setLoading(true);
    const dispatchId = Math.floor(100000 + Math.random() * 900000);

    try {
      const updatePromises = selectedBookings.map((booking) => 
        updateBooking({
          token: session.accessToken,
          payload: { 
            id: booking._id, 
            driverId: selectedDriver.value,
            status: "pendingAccept",
            dispatchIds: dispatchId
          },
        })
      );

      await Promise.all(updatePromises);
      getBookings();
      setSelectedDriver(null);
      setSelectedRowKeys([]);
      setSelectedBookings([]);
    } catch (error) {
      console.error('Error dispatching bookings:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedDriver, selectedBookings, session?.accessToken, getBookings]);

  // Memoize columns configuration to prevent re-creation on every render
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
        <Tooltip placement="topLeft" overlayClassName="cursor-default"  title={text}>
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
          default:
            color = "default";
        }

        if (status === "Complete" && record.image) {
          return (
            <Tooltip
              placement="topLeft"
              overlayClassName="cursor-default"
              title={
                <div className="flex flex-col items-center">
                  <span>{status}</span>
                  <Image
                    src={record.image}
                    alt="status"
                    className="mt-2 rounded-md"
                    width={120}
                  />
                </div>
              }
            >
              <Tag color={color} className="text-xs">{status.toUpperCase()}</Tag>
            </Tooltip>
          );
        }

        return <Tag color={color} className="text-xs">{status.toUpperCase()}</Tag>;
      },
    },
  ], []);

  return (
    <div className=" bg-gray-50">
      <p className="bg-green px-2 sm:px-4 py-2 sm:py-1 border-t text-center text-lg sm:text-xl md:text-2xl text-white font-bold">
        Dispatch Bookings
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
                  placeholder="Search bookings..."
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
                      Total Bookings: {bookings.length}
                    </span>
                  )}
                </div>
              </div>
              
              <div>
                <Button
                  onClick={() => {
                    const allKeys = filteredBookings.map(booking => booking._id);
                    setSelectedRowKeys(allKeys);
                    setSelectedBookings(filteredBookings);
                  }}
                  disabled={filteredBookings.length === 0}
                  className="bg-[#00B56C] text-white hover:!border-[#00B56C] text-xs font-medium sm:text-sm"
                  style={{ borderColor: '#00B56C', height: '40px',
                      minWidth: '100px',
                      padding: '0 20px' }}
                  onMouseEnter={(e) => {
                    if (filteredBookings.length > 0) {
                      e.currentTarget.style.color = 'black';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (filteredBookings.length > 0) {
                      e.currentTarget.style.color = 'white';
                    }
                  }}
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
                    style={{ borderColor: '#00B56C', height: '40px',
                      minWidth: '100px',
                      }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = 'black';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = 'white';
                    }}
                    size="middle"
                  >
                    Clear Selection
                  </Button>
              </div>
            
            </div>
          </div>

          {/* Table Section */}
          <div className="p-0" style={{ minHeight: '300px' }}>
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
                  pageSize: 4,
                  showSizeChanger: false,
                  showQuickJumper: false,
                  showTotal: (total, range) => 
                    `Showing ${range[0]}-${range[1]} of ${total} items${searchText ? ' (filtered)' : ''}`,
                  size: "default",
                  responsive: true,
                  position: ['bottomCenter'],
                   className: "custom-pagination"
                }}
                rowSelection={rowSelection}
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
                  emptyText: searchText ? 'No bookings match your search' : 'No bookings available'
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

        {/* Selected Bookings Table */}
        {selectedBookings.length > 0 && (
          <div className="px-4 bg-white rounded-lg border border-black shadow-lg overflow-hidden">
            {/* <div className="bg-gray-50 px-4 py-3">
              <h3 className="text-lg font-semibold text-gray-800 m-0">
                Selected Bookings ({selectedBookings.length})
              </h3>
            </div> */}
            
            {/* Action Buttons Section */}
            <div className="bg-white px-4 py-3 border-b border-gray-200">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                
                {/* Left side: Driver Select and Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-2 flex-1">
                  <div className="w-full sm:w-64">
                    <Select
                      onChange={(e) => setSelectedDriver(e)}
                      value={selectedDriver}
                      options={driverOptions}
                      placeholder="Select driver"
                      isClearable
                      isSearchable
                      noOptionsMessage={() => "No options available"}
                      className="text-sm"
                      maxMenuHeight={driverOptions.length > 5 ? 200 : undefined}
                      styles={{
                        control: (provided) => ({ 
                          ...provided, 
                          minHeight: "36px",
                          fontSize: "14px"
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
                          maxHeight: driverOptions.length > 5 ? '200px' : 'auto',
                          overflowY: driverOptions.length > 5 ? 'auto' : 'visible',
                        }),
                      }}
                    />
                  </div>
                  
                  {/* <Button
                    onClick={handleAllocated}
                    disabled={!selectedDriver || loading}
                    className="bg-[#00B56C] text-white hover:!border-[#00B56C] py-2 text-sm sm:text-sm"
                    style={{ borderColor: '#00B56C' }}
                    onMouseEnter={(e) => {
                      if (selectedDriver && !loading) {
                        e.currentTarget.style.color = 'black';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (selectedDriver && !loading) {
                        e.currentTarget.style.color = 'white';
                      }
                    }}
                    size="middle"
                  >
                    Allocated
                  </Button>

                  <Button
                    onClick={handleDispatch}
                    disabled={!selectedDriver || loading}
                    className="bg-[#00B56C] text-white hover:!border-[#00B56C] text-xs sm:text-sm"
                    style={{ borderColor: '#00B56C' }}
                    onMouseEnter={(e) => {
                      if (selectedDriver && !loading) {
                        e.currentTarget.style.color = 'black';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (selectedDriver && !loading) {
                        e.currentTarget.style.color = 'white';
                      }
                    }}
                    size="middle"
                  >
                    Dispatch
                  </Button> */}
                  
   <Button
                    onClick={handleAllocated}
                    disabled={!selectedDriver || loading}
                    className="bg-[#00B56C] text-white hover:!border-[#00B56C] text-sm font-medium"
                    style={{ 
                      borderColor: '#00B56C',
                      height: '40px',
                      minWidth: '100px',
                      padding: '0 20px'
                    }}
                    onMouseEnter={(e) => {
                      if (selectedDriver && !loading) {
                        e.currentTarget.style.color = 'black';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (selectedDriver && !loading) {
                        e.currentTarget.style.color = 'white';
                      }
                    }}
                  >
                    Allocated
                  </Button>

                  <Button
                    onClick={handleDispatch}
                    disabled={!selectedDriver || loading}
                    className="bg-[#00B56C] text-white hover:!border-[#00B56C] text-sm font-medium"
                    style={{ 
                      borderColor: '#00B56C',
                      height: '40px',
                      minWidth: '100px',
                      padding: '0 20px'
                    }}
                    onMouseEnter={(e) => {
                      if (selectedDriver && !loading) {
                        e.currentTarget.style.color = 'black';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (selectedDriver && !loading) {
                        e.currentTarget.style.color = 'white';
                      }
                    }}
                  >
                    Allocated & Dispatch
                  </Button>
                </div>

                {/* Right side: Clear Selection Button */}
                <div className="bg-gray-50 px-4 py-3">
              <h3 className="text-lg font-semibold text-gray-800 m-0">
                Selected Bookings ({selectedBookings.length})
              </h3>
            </div>
               {/*  <div>
                  <Button 
                    onClick={() => {
                      setSelectedRowKeys([]);
                      setSelectedBookings([]);
                      setSelectedDriver(null);
                    }}
                    className="bg-[#00B56C] text-white hover:!border-[#00B56C] text-xs font-medium sm:text-sm"
                    style={{ borderColor: '#00B56C', height: '40px',
                      minWidth: '100px',
                      padding: '0 20px' }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = 'black';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = 'white';
                    }}
                    size="middle"
                  >
                    Clear Selection
                  </Button>

                  
                </div> */}
              </div>
            </div>

             <div
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: "300px",
        height: "100%", // or fixed like '400px'
        justifyContent: "space-between",
        padding: "0",
      }}
       onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
    >
      <Table
        rowKey="_id"
        columns={columns}
        dataSource={paginatedData}
        pagination={false} // disable built-in pagination
        scroll={{ x: 800 }}
        style={{
          border: "none",
        }}
        onRow={(record) => ({
                  onContextMenu: (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                   
                  },
                })}
        className="custom-table"
        size="middle"
        rowClassName={(_, index) =>
          index % 2 === 1 ? "bg-gray-50" : "bg-white"
        }
      />

      {/* Manual pagination */}
      <div style={{ display: "flex", justifyContent: "center", marginTop: "16px", marginBottom:"16px" }}>
        <Pagination
          current={currentPage}
          pageSize={pageSize}
          total={selectedBookings.length}
          onChange={(page) => setCurrentPage(page)}
          showSizeChanger={false}
          showQuickJumper={false}
          showTotal={(total, range) =>
            `Showing ${range[0]}-${range[1]} of ${total} items`
          }
        />
      </div>
    </div>
          </div>
        )}
      </div>

      {viewModal && selectedBooking && (
        <CustomModal
          title="View Booking Details"
          color="bg-green"
          onClose={() => {
            setViewModal(false);
            setSelectedBooking(null);
          }}
         width="w-[100rem]"
          height="max-h-[37rem] min-h-[37rem]"
        >
          <div className="max-h-[70vh] overflow-y-auto">
            <div className="flex">
              <div className="w-full px-4 pb-0 w-[70rem]">
                {/* First Row - Date/Time/Booking Type */}
                <div className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end mb-4">
                  {/* Pickup Date */}
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pickup Date
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none ">
                      {selectedBooking?.date || "N/A"}
                    </div>
                  </div>

                  {/* Pickup Time */}
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pickup Time
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.time || "N/A"}
                    </div>
                  </div>

                  {/* Booking Type */}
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

                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Multi Booking
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.multiBooking ? "Yes" : "No"}
                    </div>
                  </div>
                </div>

                {/* Second Row - Pickup/Destination */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
                  {/* Pickup Point */}
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pickup Point
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.pickup || "N/A"}
                    </div>
                  </div>

                  {/* Pickup Notes */}
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pickup Notes
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.pickupNotes || "N/A"}
                    </div>
                  </div>

                   <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Destination
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.destination || "N/A"}
                    </div>
                  </div>

                  {/* Destination Notes */}
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Destination Notes
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.destinationNotes || "N/A"}
                    </div>
                  </div>


                </div>

                {/* Third Row - Destination/Destination Notes */}
                {/* <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
                  
                 
                </div> */}

                {/* Fourth Row - Name/Contact/Email */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                  {/* Name */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Name
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.name || "N/A"}
                    </div>
                  </div>

                  {/* Mobile */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Mobile
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.contact || "N/A"}
                    </div>
                  </div>

                  {/* Email */}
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
                  {/* Pick Driver */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Driver
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.driverId || "N/A"}
                    </div>
                  </div>

                  {/* Pick Vehicle */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Vehicle
                    </label>
                    <div className="form-input w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none">
                      {selectedBooking?.vehicleReg || "N/A"}
                    </div>
                  </div>
                </div>

                {/* Sixth Row - Special Request (full width) */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Special Requirements
                  </label>
                  <div className="form-textarea w-full border rounded p-2 text-sm bg-gray-100 cursor-default select-none" style={{ minHeight: '80px' }}>
                    {selectedBooking?.description || "N/A"}
                  </div>
                </div>

                {/* Seventh Row - Journey Type and Confirmation Email */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  {/* Pick Service Type */}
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

                  <div className="flex items-center col-span-2 ml-4 mt-5">
                    <label className="inline-flex items-center">
                      <input
                        type="checkbox"
                        className="form-checkbox h-4 w-4 text-green-600 "
                        checked={selectedBooking?.confirmEmail === true}
                        disabled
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

                  {/* <div className="flex items-center col-span-1">
                   
                  </div> */}
                </div>
              </div>
             
            </div>
          </div>
        </CustomModal>
      )}

    </div>
  );
}

// Export memoized component for better performance
export default memo(Dispatch);
