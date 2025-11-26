"use client";
import React, { useEffect, useMemo, useState } from "react";
// Using CSS animations instead of framer-motion
import { VehicleData } from "@/types/vehicle";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { getevents } from "@/utils/API_CALLS";
import { useSession } from "next-auth/react";

interface DashboardChartsProps {
  vehicleData: VehicleData[];
}

const COLORS = {
  moving: "#10B981",
  parked: "#6B7280",
  paused: "#F59E0B",
  bike: "#3B82F6",
  car: "#8B5CF6",
  boat: "#06B6D4"
};

export default function DashboardCharts({ vehicleData }: DashboardChartsProps) {
  let { data: session } = useSession();
  const [eventsData, setEventdata] = useState([])

  // Process data for charts
  async function getEventsdata() {
    let data = (await getevents(session?.clientId, session?.accessToken
    ))?.data;
    if (data?.length != 0) {
      setEventdata(data.filter((i) => {
        return i["Harsh Acceleration"] > 0 || i["Harsh Break"] > 0 || i["Harsh Cornering"] > 0
          || i["Over Speeding"] > 0
      }).map((i) => {
        return {
          vehicle: i.name,
          harshAcceleration: i["Harsh Acceleration"],
          harshBraking: i["Harsh Break"],
          cornering: i["Harsh Cornering"],
          overspeed: i["Over Speeding"],
          totalEvents: i["Harsh Acceleration"] +
            i["Harsh Break"] +
            i["Harsh Cornering"] +
            i["Over Speeding"]

        }
      })
      );
    }
  }
  useEffect(() => {
    getEventsdata();
  }, []);
  
  const chartData = useMemo(() => {
    const statusData = vehicleData.reduce((acc, vehicle) => {
      const status = vehicle.vehicleStatus || "Unknown";
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // const typeData = vehicleData.reduce((acc, vehicle) => {
    //   const type = vehicle.vehicleType || "Unknown";
    //   acc[type] = (acc[type] || 0) + 1;
    //   return acc;
    // }, {} as Record<string, number>);

    const speedData = vehicleData
      .filter(v => v.gps?.speed > 0)
      .map(v => ({
        vehicle: v.vehicleReg?.substring(0, 8) || "Unknown",
        speed: v.gps.speed,
        status: v.vehicleStatus
      }))
      .slice(0, 10); // Top 10 vehicles by speed

const TripCount = vehicleData
      .filter(v => v.tripcount > 0)
      .map(v => ({
        vehicle: v.vehicleReg?.substring(0, 8) || "Unknown",
        trips: v.tripcount,
        status: v.vehicleStatus
      }))

    // Distance data for vehicles with odometer readings
    const distanceData = vehicleData
      .filter(v => v.distance && Number(v.distance.split(" ")?.[0]) > 0)
      .map(v => ({
        vehicle: v.vehicleReg?.substring(0, 8) || "Unknown",
        distance: Number(v.distance.split(" ")?.[0]),
        status: v.vehicleStatus
      }))
      .sort((a, b) => b.distance - a.distance)
      .slice(0, 10); // Top 10 vehicles by distance

    // Service and Document data
    const serviceData = vehicleData.map(v => ({
      vehicle: v.vehicleReg?.substring(0, 8) || "Unknown",
      service: v.service || 0,
      document: v.document || 0,
      dueService: v.dueservice || 0,
      dueSoonService: v.duesoonservice || 0,
      dueDocument: v.duedocument || 0,
      dueSoonDocument: v.duesoondocument || 0
    })).filter(v => v.service > 0 || v.document > 0 || v.dueService > 0 || v.dueSoonService > 0 || v.dueDocument > 0 || v.dueSoonDocument > 0);



    // Service/Document status pie chart data
    const serviceStatusData = [
      { name: 'Completed Service', value: vehicleData.reduce((sum, v) => sum + (v.service || 0), 0), color: '#10B981' },
      { name: 'Due Service', value: vehicleData.reduce((sum, v) => sum + (v.dueservice || 0), 0), color: '#EF4444' },
      { name: 'Due Soon Service', value: vehicleData.reduce((sum, v) => sum + (v.duesoonservice || 0), 0), color: '#F59E0B' }
    ];

    const documentStatusData = [
      { name: 'Completed Document', value: vehicleData.reduce((sum, v) => sum + (v.document || 0), 0), color: '#10B981' },
      { name: 'Due Document', value: vehicleData.reduce((sum, v) => sum + (v.duedocument || 0), 0), color: '#EF4444' },
      { name: 'Due Soon Document', value: vehicleData.reduce((sum, v) => sum + (v.duesoondocument || 0), 0), color: '#F59E0B' }
    ];

    return {
      statusPie: Object.entries(statusData).map(([name, value]) => ({
        name,
        value,
        color: name === "Moving" ? COLORS.moving :
          name === "Parked" ? COLORS.parked :
            name === "Pause" ? COLORS.paused : "#9CA3AF"
      })),
      // typePie: Object.entries(typeData).map(([name, value]) => ({
      //   name,
      //   value,
      //   color: name === "Bike1" ? COLORS.bike :
      //          name === "Car" ? COLORS.car :
      //          name === "Boat" ? COLORS.boat : "#9CA3AF"
      // })),
      speedBar: speedData,
      distanceBar: distanceData,
      serviceData,
      eventsData,
      serviceStatusData,
      documentStatusData,
      TripCount
    };
  }, [vehicleData]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="font-medium">{`${label}`}</p>
          <p className="text-sm text-gray-600">
            Trips: <span className="font-semibold">{payload[0].value}</span>
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-8">
      {/* Vehicle Status Distribution */}
      {/* <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-fade-in">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Vehicle Status Distribution</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData.statusPie}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {chartData.statusPie.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div> */}

      {/* Vehicle Type Distribution */}
      {/* <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-fade-in" style={{ animationDelay: '0.1s' }}>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Vehicle Type Distribution</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData.typePie}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {chartData.typePie.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div> */}

      {/* Speed Analysis */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-fade-in" style={{ animationDelay: '0.2s' }}>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Vehicle Trips</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData.TripCount}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="vehicle"
                angle={-45}
                textAnchor="end"
                height={80}
                fontSize={12}
              />
              <YAxis />
              <Tooltip content={<CustomTooltip />} />
              <Bar
                dataKey="trips"
                fill="#10B981"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Distance Analysis */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-fade-in" style={{ animationDelay: '0.3s' }}>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Vehicles by Distance</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData.distanceBar}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="vehicle"
                angle={-45}
                textAnchor="end"
                height={80}
                fontSize={12}
              />
              <YAxis />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
                        <p className="font-medium">{`${label}`}</p>
                        <p className="text-sm text-gray-600">
                          Distance: <span className="font-semibold">{payload[0].value?.toLocaleString()} km</span>
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar
                dataKey="distance"
                fill="#3B82F6"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Service Status Distribution
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-fade-in" style={{ animationDelay: '0.4s' }}>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Service Status Distribution</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData.serviceStatusData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {chartData.serviceStatusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-fade-in" style={{ animationDelay: '0.5s' }}>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Document Status Distribution</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData.documentStatusData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {chartData.documentStatusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div> */}

      {/* Vehicle Events by Type */}
      {/* <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-fade-in" style={{ animationDelay: '0.6s' }}>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Vehicle Events by Type</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData.eventsData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="vehicle"
                angle={-45}
                textAnchor="end"
                height={80}
                fontSize={12}
              />
              <YAxis />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
                        <p className="font-medium">{`${label}`}</p>
                        <div className="space-y-1">
                          {payload.map((entry, index) => (
                            <p key={index} className="text-sm text-gray-600">
                              {entry.name}: <span className="font-semibold">{entry.value}</span>
                            </p>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend />
              <Bar dataKey="harshAcceleration" stackId="a" fill="#EF4444" name="Harsh Acceleration" />
              <Bar dataKey="harshBraking" stackId="a" fill="#F59E0B" name="Harsh Braking" />
              <Bar dataKey="cornering" stackId="a" fill="#F59E0B" name="Cornering" />
              <Bar dataKey="overspeed" stackId="a" fill="#8B5CF6" name="Overspeed" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div> */}
    </div>
  );
}
