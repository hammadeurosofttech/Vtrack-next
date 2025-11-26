"use client";
import React, { useEffect, useMemo, useState } from "react";
import { VehicleData } from "@/types/vehicle";
import {
  AccessTime as ClockIcon,
  LocationOn as MapPinIcon,
  LocalGasStation as FuelIcon,
  Warning as ExclamationTriangleIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as XCircleIcon
} from "@mui/icons-material";
import { useSession } from "next-auth/react";
import { getevents } from "@/utils/API_CALLS";

interface DashboardStatsProps {
  vehicleData: VehicleData[];
}

export default function DashboardStats({ vehicleData }: DashboardStatsProps) {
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
  function setTimeformat(str) {
    let s = Number(str);
    let h = parseInt(s / 3600);
    // s -= h * 3600;
    // let m = parseInt(s / 60);
    // s -= m * 60;
    const parts = [];
    if (h > 0) parts.push(`${h} hr(s)`);
    // if (m > 0) parts.push(`${m}min`);
    // if (s > 0) parts.push(`${s}sec`);
    return parts.length > 0 ? parts.join(" ") : "0 hr";
  }
  const stats = useMemo(() => {
    const totalVehicles = vehicleData.length;
    const movingVehicles = vehicleData.filter(v => v.vehicleStatus === "Moving");
    const parkedVehicles = vehicleData.filter(v => v.vehicleStatus === "Parked");
    const pausedVehicles = vehicleData.filter(v => v.vehicleStatus === "Pause");

    // Calculate average speed
    const speeds = vehicleData
      .filter(v => v.gps?.speed > 0)
      .map(v => v.gps.speed);
    const avgSpeed = speeds.length > 0 ? speeds.reduce((a, b) => a + b, 0) / speeds.length : 0;

    // Calculate total distance from odometer
    const totalDistance = vehicleData.reduce((sum, v) => {
      const distance = v.distance.split(" ")?.[0] ? Number(v.distance.split(" ")?.[0]) : 0;
      return sum + distance;
    }, 0);


    // Calculate today's driving time based on ignition status and timestamps
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayDrivingTime = vehicleData.reduce((totalTime, vehicle) => {
      // if (vehicle.ignition === 1 && vehicle.lastignitionOn) {
      //   const ignitionTime = new Date(vehicle.lastignitionOn);
      //   if (ignitionTime >= today) {
      //     const now = new Date();
      //     const drivingDuration = now.getTime() - ignitionTime.getTime();
      //     return totalTime + Math.max(0, drivingDuration);
      //   }
      // }
      return totalTime + vehicle.drivingraw;
    }, 0);

    // Convert milliseconds to hours
    const todayDrivingHours = setTimeformat(todayDrivingTime)
    //  Math.round((todayDrivingTime / (1000 * 60 * 60)) * 10) / 10;

    // Calculate average distance per vehicle
    const avgDistancePerVehicle = totalVehicles > 0 ? totalDistance / totalVehicles : 0;

    // Fuel level analysis
    const fuelData = vehicleData.filter(v =>
      (v.fuel !== undefined && v.fuel !== null) ||
      (v.fuelp !== undefined && v.fuelp !== null) ||
      (v.fuelLevel !== undefined && v.fuelLevel !== null)
    ).map(v => {
      return {
        ...v,
        fuel: v.fuel || v.fuelp || ((v.fuelLevel / v.fuelTankCapacity) * 100)


      }
    }
    )
    const lowFuelVehicles = fuelData.filter(v =>
      v.fuel <= v.fuelLowLevel
    ).length;
    const avgFuelLevel = fuelData.length > 0
      ? fuelData.reduce((sum, v) => sum + (v.fuel || 0), 0) / fuelData.length
      : 0;

    // Ignition status
    const ignitionOnVehicles = vehicleData.filter(v => v.ignition === 1).length;
    const ignitionOffVehicles = vehicleData.filter(v => v.ignition === 0).length;

    // Zone analysis
    const vehiclesInZone = vehicleData.filter(v => v.zone && v?.zone?.zoneName !== "").length;
    const vehiclesOutOfZone = totalVehicles - vehiclesInZone;

    // Service and Document metrics
    const totalService = vehicleData.reduce((sum, v) => sum + (v.service || 0), 0);
    const totalDocument = vehicleData.reduce((sum, v) => sum + (v.document || 0), 0);
    const dueService = vehicleData.reduce((sum, v) => sum + (v.dueservice || 0), 0);
    const dueSoonService = vehicleData.reduce((sum, v) => sum + (v.duesoonservice || 0), 0);
    const dueDocument = vehicleData.reduce((sum, v) => sum + (v.duedocument || 0), 0);
    const dueSoonDocument = vehicleData.reduce((sum, v) => sum + (v.duesoondocument || 0), 0);

    // Vehicle Events Analysis
    const totalHarshAcceleration = eventsData.reduce((sum, v) => {
      return sum + v.harshAcceleration || 0
    }, 0);

    const totalHarshBraking = eventsData.reduce((sum, v) => {
      return sum + v.harshBraking || 0
    }, 0);

    const totalCornering = eventsData.reduce((sum, v) => {
      return sum + v.cornering || 0
    }, 0);

    const totalOverspeed = eventsData.reduce((sum, v) => {
      return sum + v.overspeed || 0
    }, 0);

    return {
      totalVehicles,
      movingVehicles: movingVehicles.length,
      parkedVehicles: parkedVehicles.length,
      pausedVehicles: pausedVehicles.length,
      avgSpeed: Math.round(avgSpeed),
      totalDistance: Math.round(totalDistance),
      avgDistancePerVehicle: Math.round(avgDistancePerVehicle),
      todayDrivingHours,
      lowFuelVehicles,
      avgFuelLevel: Math.round(avgFuelLevel),
      ignitionOnVehicles,
      ignitionOffVehicles,
      vehiclesInZone,
      vehiclesOutOfZone,
      // Service metrics
      totalService,
      totalDocument,
      dueService,
      dueSoonService,
      dueDocument,
      dueSoonDocument,
      // Event metrics
      totalHarshAcceleration,
      totalHarshBraking,
      totalCornering,
      totalOverspeed
    };
  }, [vehicleData]);

  const statCards = [
    {
      title: "Today's Total Distance",
      value: `${stats.totalDistance.toLocaleString()} km`,
      icon: MapPinIcon,
      color: "blue",
      bgColor: "bg-blue-50",
      textColor: "text-blue-600",
      borderColor: "border-blue-200"
    },
    {
      title: "Today's Driving Time",
      value: `${stats.todayDrivingHours}`,
      icon: ClockIcon,
      color: "green",
      bgColor: "bg-green-50",
      textColor: "text-green-600",
      borderColor: "border-green-200"
    },
    {
      title: "Avg Distance/Vehicle",
      value: `${stats.avgDistancePerVehicle.toLocaleString()} km`,
      icon: MapPinIcon,
      color: "purple",
      bgColor: "bg-purple-50",
      textColor: "text-purple-600",
      borderColor: "border-purple-200"
    },
    {
      title: "Average Speed",
      value: `${stats.avgSpeed} km/h`,
      icon: ClockIcon,
      color: "orange",
      bgColor: "bg-orange-50",
      textColor: "text-orange-600",
      borderColor: "border-orange-200"
    },
    {
      title: "Low Fuel Alert",
      value: `${stats.lowFuelVehicles} vehicles`,
      icon: ExclamationTriangleIcon,
      color: "red",
      bgColor: "bg-red-50",
      textColor: "text-red-600",
      borderColor: "border-red-200"
    },
    {
      title: "Ignition On",
      value: `${stats.ignitionOnVehicles} vehicles`,
      icon: CheckCircleIcon,
      color: "green",
      bgColor: "bg-green-50",
      textColor: "text-green-600",
      borderColor: "border-green-200"
    }
  ];

  return (
    <div className="space-y-6">
      {/* Key Statistics */}
      {/* <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-fade-in">
        <h3 className="text-lg font-semibold text-gray-900 mb-6">Key Statistics</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {statCards.map((card, index) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className={`${card.bgColor} ${card.borderColor} border rounded-lg p-4 hover:shadow-md transition-all duration-300 animate-scale-in`}
                style={{ animationDelay: `${index * 0.1}s` }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600 mb-1">
                      {card.title}
                    </p>
                    <p className="text-2xl font-bold text-gray-900">
                      {card.value}
                    </p>
                  </div>
                  <div className={`${card.textColor} p-2 rounded-lg bg-white shadow-sm`}>
                    <Icon sx={{ fontSize: 24 }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div> */}

      {/* Vehicle Status Overview */}
      {/* <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-fade-in" style={{ animationDelay: '0.1s' }}>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Vehicle Status Overview</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
            <div className="flex items-center">
              <CheckCircleIcon sx={{ fontSize: 20, color: '#10B981', marginRight: '12px' }} />
              <span className="font-medium text-gray-900">Moving Vehicles</span>
            </div>
            <span className="text-2xl font-bold text-green-600">{stats.movingVehicles}</span>
          </div>

          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center">
              <XCircleIcon sx={{ fontSize: 20, color: '#6B7280', marginRight: '12px' }} />
              <span className="font-medium text-gray-900">Parked Vehicles</span>
            </div>
            <span className="text-2xl font-bold text-gray-600">{stats.parkedVehicles}</span>
          </div>

          <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg">
            <div className="flex items-center">
              <ClockIcon sx={{ fontSize: 20, color: '#F59E0B', marginRight: '12px' }} />
              <span className="font-medium text-gray-900">Paused Vehicles</span>
            </div>
            <span className="text-2xl font-bold text-yellow-600">{stats.pausedVehicles}</span>
          </div>
        </div>
      </div> */}

      {/* Zone & Fuel Analysis */}
      {/* <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-fade-in" style={{ animationDelay: '0.2s' }}>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Zone & Fuel Analysis</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-blue-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">In Zone</span>
              <MapPinIcon sx={{ fontSize: 20, color: '#3B82F6' }} />
            </div>
            <p className="text-2xl font-bold text-blue-600">{stats.vehiclesInZone}</p>
            <p className="text-xs text-gray-500 mt-1">
              {stats.vehiclesInZone} vehicles in zone
            </p>
          </div>

          <div className="p-4 bg-orange-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">Avg Fuel Level</span>
              <FuelIcon sx={{ fontSize: 20, color: '#F59E0B' }} />
            </div>
            <p className="text-2xl font-bold text-orange-600">{stats.avgFuelLevel}%</p>
            <p className="text-xs text-gray-500 mt-1">
              {stats.lowFuelVehicles} vehicles need fuel
            </p>
          </div>
        </div>
      </div> */}

      {/* Distance & Driving Time Analysis */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-fade-in" style={{ animationDelay: '0.3s' }}>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Distance & Driving Time Analysis</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-4 bg-blue-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">Total Fleet Distance</span>
              <MapPinIcon sx={{ fontSize: 20, color: '#3B82F6' }} />
            </div>
            <p className="text-3xl font-bold text-blue-600">{stats.totalDistance.toLocaleString()} km</p>
            <p className="text-xs text-gray-500 mt-1">
              Average: {stats.avgDistancePerVehicle.toLocaleString()} km per vehicle
            </p>
          </div>

          <div className="p-4 bg-green-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">Today's Driving Time</span>
              <ClockIcon sx={{ fontSize: 20, color: '#10B981' }} />
            </div>
            <p className="text-3xl font-bold text-green-600">{stats.todayDrivingHours}</p>
            <p className="text-xs text-gray-500 mt-1">
              Active vehicles with ignition on
            </p>
          </div>
        </div>
      </div>

      {/* Service & Document Status */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-fade-in" style={{ animationDelay: '0.4s' }}>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Service & Document Status</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="p-4 bg-blue-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">Total Service</span>
              <CheckCircleIcon sx={{ fontSize: 20, color: '#3B82F6' }} />
            </div>
            <p className="text-2xl font-bold text-blue-600">{stats.totalService}</p>
            <p className="text-xs text-gray-500 mt-1">Completed services</p>
          </div>

          <div className="p-4 bg-green-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">Total Documents</span>
              <CheckCircleIcon sx={{ fontSize: 20, color: '#10B981' }} />
            </div>
            <p className="text-2xl font-bold text-green-600">{stats.totalDocument}</p>
            <p className="text-xs text-gray-500 mt-1">Completed documents</p>
          </div>

          <div className="p-4 bg-red-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">Due Service</span>
              <ExclamationTriangleIcon sx={{ fontSize: 20, color: '#EF4444' }} />
            </div>
            <p className="text-2xl font-bold text-red-600">{stats.dueService}</p>
            <p className="text-xs text-gray-500 mt-1">Overdue services</p>
          </div>

          <div className="p-4 bg-yellow-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">Due Soon Service</span>
              <ClockIcon sx={{ fontSize: 20, color: '#F59E0B' }} />
            </div>
            <p className="text-2xl font-bold text-yellow-600">{stats.dueSoonService}</p>
            <p className="text-xs text-gray-500 mt-1">Services due soon</p>
          </div>

          <div className="p-4 bg-red-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">Due Document</span>
              <ExclamationTriangleIcon sx={{ fontSize: 20, color: '#EF4444' }} />
            </div>
            <p className="text-2xl font-bold text-red-600">{stats.dueDocument}</p>
            <p className="text-xs text-gray-500 mt-1">Overdue documents</p>
          </div>

          <div className="p-4 bg-yellow-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">Due Soon Document</span>
              <ClockIcon sx={{ fontSize: 20, color: '#F59E0B' }} />
            </div>
            <p className="text-2xl font-bold text-yellow-600">{stats.dueSoonDocument}</p>
            <p className="text-xs text-gray-500 mt-1">Documents due soon</p>
          </div>
        </div>
      </div>

      {/* Vehicle Events Analysis */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-fade-in" style={{ animationDelay: '0.5s' }}>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Vehicle Events Analysis</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-red-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">Harsh Acceleration</span>
              <ExclamationTriangleIcon sx={{ fontSize: 20, color: '#EF4444' }} />
            </div>
            <p className="text-2xl font-bold text-red-600">{stats.totalHarshAcceleration}</p>
            <p className="text-xs text-gray-500 mt-1">Events today</p>
          </div>

          <div className="p-4 bg-orange-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">Harsh Braking</span>
              <ExclamationTriangleIcon sx={{ fontSize: 20, color: '#F59E0B' }} />
            </div>
            <p className="text-2xl font-bold text-orange-600">{stats.totalHarshBraking}</p>
            <p className="text-xs text-gray-500 mt-1">Events today</p>
          </div>

          <div className="p-4 bg-yellow-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">Harsh Cornering</span>
              <ClockIcon sx={{ fontSize: 20, color: '#F59E0B' }} />
            </div>
            <p className="text-2xl font-bold text-yellow-600">{stats.totalCornering}</p>
            <p className="text-xs text-gray-500 mt-1">Events today</p>
          </div>

          <div className="p-4 bg-purple-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">Over Speed</span>
              <ExclamationTriangleIcon sx={{ fontSize: 20, color: '#8B5CF6' }} />
            </div>
            <p className="text-2xl font-bold text-purple-600">{stats.totalOverspeed}</p>
            <p className="text-xs text-gray-500 mt-1">Events today</p>
          </div>
        </div>
      </div>
    </div>
  );
}
