"use client";
import React, { useEffect, useState, useRef } from "react";
import { useSession } from "next-auth/react";
import { socket } from "@/utils/socket";
import { VehicleData } from "@/types/vehicle";
import uniqueDataByIMEIAndLatestTimestamp from "@/utils/uniqueDataByIMEIAndLatestTimestamp";
import countCars from "@/utils/countCars";
import DashboardMetrics from "@/components/Dashboard/DashboardMetrics";
import DashboardCharts from "@/components/Dashboard/DashboardCharts";
import DashboardStats from "@/components/Dashboard/DashboardStats";
// Using CSS animations instead of framer-motion

export default function Dashboard() {
  const { data: session } = useSession();
  const [isOnline, setIsOnline] = useState(false);
  const [vehicleData, setVehicleData] = useState<VehicleData[]>([]);
  const [loading, setLoading] = useState(true);
  const carData = useRef<VehicleData[]>([]);
  useEffect(() => {
    setIsOnline(navigator.onLine);
  }, []);
  // Socket connection and data handling
  useEffect(() => {
    if (isOnline && session?.clientId) {
      try {
        socket.io.opts.query = { clientId: session?.clientId };
        socket.connect();
        socket.on(
          "message",
          async (data: { cacheList: VehicleData[] } | null | undefined) => {
            if (data === null || data === undefined) {
              return;
            }

            const uniqueData = uniqueDataByIMEIAndLatestTimestamp(
              data?.cacheList
            );

            setVehicleData(uniqueData);
            carData.current = uniqueData;
            setLoading(false);
          }
        );
      } catch (err) {
        console.error("Socket connection error:", err);
        setLoading(false);
      }
    }
    if (!isOnline) {
      socket.disconnect();
    }
    return () => {
      socket.disconnect();
    };
  }, [isOnline, session?.clientId]);

  const { countParked, countMoving, countPause } = countCars(vehicleData);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <p className="bg-green px-2 sm:px-4 py-2 sm:py-1 border-t text-center text-lg sm:text-xl md:text-2xl text-white font-bold">
        Dashboard
      </p>
      {/* Header */}
      {/* <div className="bg-white shadow-sm border-b">
        <div className=" mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Vehicle Dashboard</h1>
              <p className="text-gray-600 mt-1">Real-time vehicle tracking and analytics</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Client: {session?.clientName}</p>
              <p className="text-sm text-gray-500">
                Status: <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${isOnline ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                  {isOnline ? 'Online' : 'Offline'}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div> */}

      {/* Main Content */}
      <div className=" mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8 animate-fade-in">
          {/* Metrics Cards */}
          <DashboardMetrics
            totalVehicles={vehicleData.length}
            parkedVehicles={countParked}
            movingVehicles={countMoving}
            pausedVehicles={countPause}
            vehicleData={vehicleData}
          />

          {/* Charts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <DashboardCharts vehicleData={vehicleData} />
            <DashboardStats vehicleData={vehicleData} />
          </div>
        </div>
      </div>
    </div>
  );
}
