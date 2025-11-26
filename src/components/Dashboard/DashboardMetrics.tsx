"use client";
import React, { useMemo } from "react";
import {
  DirectionsCar as CarIcon,
  Pause as PauseIcon,
  PlayArrow as PlayIcon,
  Stop as StopIcon,
  LocalShipping as TruckIcon,
  TwoWheeler as BikeIcon,
  DirectionsBoat as ShipIcon
} from "@mui/icons-material";
import {
  AccessTime as ClockIcon,
  LocationOn as MapPinIcon,
  LocalGasStation as FuelIcon,
  Warning as ExclamationTriangleIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as XCircleIcon
} from "@mui/icons-material";
import { VehicleData } from "@/types/vehicle";

interface DashboardMetricsProps {
  totalVehicles: number;
  parkedVehicles: number;
  movingVehicles: number;
  pausedVehicles: number;
  vehicleData: VehicleData[];
}

const metricCards = [
  {
    title: "Total Vehicles",
    value: "totalVehicles",
    icon: TruckIcon,
    color: "blue",
    bgColor: "bg-blue-50",
    textColor: "text-blue-600",
    borderColor: "border-blue-200",
    iconBg: "bg-blue-100"
  },
  {
    title: "Moving",
    value: "movingVehicles",
    icon: PlayIcon,
    color: "green",
    bgColor: "bg-green-50",
    textColor: "text-green-600",
    borderColor: "border-green-200",
    iconBg: "bg-green-100"
  },
  {
    title: "Parked",
    value: "parkedVehicles",
    icon: StopIcon,
    color: "gray",
    bgColor: "bg-gray-50",
    textColor: "text-gray-600",
    borderColor: "border-gray-200",
    iconBg: "bg-gray-100"
  },
  {
    title: "Paused",
    value: "pausedVehicles",
    icon: PauseIcon,
    color: "yellow",
    bgColor: "bg-yellow-50",
    textColor: "text-yellow-600",
    borderColor: "border-yellow-200",
    iconBg: "bg-yellow-100"
  }
];

export default function DashboardMetrics({
  totalVehicles,
  parkedVehicles,
  movingVehicles,
  pausedVehicles,
  vehicleData
}: DashboardMetricsProps) {
  const metrics = {
    totalVehicles,
    parkedVehicles,
    movingVehicles,
    pausedVehicles
  };

  function setTimeformat(str) {
    let s = Number(str);
    let h = parseInt(s / 3600);
    const parts = [];
    if (h > 0) parts.push(`${h} hr`);
    return parts.length > 0 ? parts.join(" ") : "0 hr";
  }

  const stats = useMemo(() => {
    const totalVehicles = vehicleData.length;
    const speeds = vehicleData
      .filter(v => v.gps?.speed > 0)
      .map(v => v.gps.speed);
    const avgSpeed = speeds.length > 0 ? speeds.reduce((a, b) => a + b, 0) / speeds.length : 0;

    const totalDistance = vehicleData.reduce((sum, v) => {
      const distance = v.distance.split(" ")?.[0] ? Number(v.distance.split(" ")?.[0]) : 0;
      return sum + distance;
    }, 0);

    const todayDrivingTime = vehicleData.reduce((totalTime, vehicle) => {
      return totalTime + vehicle.drivingraw;
    }, 0);

    const todayDrivingHours = setTimeformat(todayDrivingTime)
    const avgDistancePerVehicle = totalVehicles > 0 ? totalDistance / totalVehicles : 0;

    const fuelData = vehicleData.filter(v =>
      (v.fuel !== undefined && v.fuel !== null) ||
      (v.fuelp !== undefined && v.fuelp !== null) ||
      (v.fuelLevel !== undefined && v.fuelLevel !== null)
    ).map(v => {
      return {
        ...v,
        fuel: v.fuel || v.fuelp || ((v.fuelLevel / v.fuelTankCapacity) * 100)
      }
    });

    const lowFuelVehicles = fuelData.filter(v =>
      v.fuel <= v.fuelLowLevel
    ).length;
    const ignitionOnVehicles = vehicleData.filter(v => v.ignition === 1).length;

    return {
      totalDistance: Math.round(totalDistance),
      todayDrivingHours,
      avgDistancePerVehicle: Math.round(avgDistancePerVehicle),
      avgSpeed: Math.round(avgSpeed),
      lowFuelVehicles,
      ignitionOnVehicles,
    };
  }, [vehicleData]);

  const statCards = [
    {
      title: "Total Distance",
      value: `${stats.totalDistance.toLocaleString()} km`,
      icon: MapPinIcon,
      color: "blue",
      bgColor: "bg-blue-50",
      textColor: "text-blue-600",
      borderColor: "border-blue-200",
      iconBg: "bg-blue-100"
    },
    {
      title: "Total Driving Time",
      value: `${stats.todayDrivingHours}`,
      icon: ClockIcon,
      color: "green",
      bgColor: "bg-green-50",
      textColor: "text-green-600",
      borderColor: "border-green-200",
      iconBg: "bg-green-100"
    },
    {
      title: "Avg Distance/Vehicle",
      value: `${stats.avgDistancePerVehicle.toLocaleString()} km`,
      icon: MapPinIcon,
      color: "purple",
      bgColor: "bg-purple-50",
      textColor: "text-purple-600",
      borderColor: "border-purple-200",
      iconBg: "bg-purple-100"
    },
    {
      title: "Avg Speed",
      value: `${stats.avgSpeed} km/h`,
      icon: ClockIcon,
      color: "orange",
      bgColor: "bg-orange-50",
      textColor: "text-orange-600",
      borderColor: "border-orange-200",
      iconBg: "bg-orange-100"
    },
    {
      title: "Low Fuel",
      value: `${stats.lowFuelVehicles} vehicles`,
      icon: ExclamationTriangleIcon,
      color: "red",
      bgColor: "bg-red-50",
      textColor: "text-red-600",
      borderColor: "border-red-200",
      iconBg: "bg-red-100"
    },
    {
      title: "Ignition On",
      value: `${stats.ignitionOnVehicles} vehicles`,
      icon: CheckCircleIcon,
      color: "green",
      bgColor: "bg-green-50",
      textColor: "text-green-600",
      borderColor: "border-green-200",
      iconBg: "bg-green-100"
    }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 md:gap-6">
      {/* Left Side - Vehicle Status Boxes */}
      <div className="lg:col-span-2">
        <div className="grid grid-cols-2 gap-3 md:gap-4">
          {metricCards.map((card, index) => {
            const value = metrics[card.value as keyof typeof metrics];
            
            return (
              <div
                key={card.title}
                className={`${card.bgColor} ${card.borderColor} border rounded-xl p-3 md:p-4 hover:shadow-md transition-all duration-200 hover:scale-105`}
              >
                <div className="text-center">
                  {/* Count in round box */}
                  <div className={`w-12 h-12 md:w-14 md:h-14 rounded-full ${card.iconBg} flex items-center justify-center shadow-sm border mx-auto mb-2`}>
                    <span className="text-lg md:text-xl font-bold text-gray-900">
                      {value}
                    </span>
                  </div>
                  
                  {/* Title */}
                  <p className="text-xs md:text-sm font-medium text-gray-600 mb-1">
                    {card.title}
                  </p>
                  
                  {/* Status */}
                  <span className={`text-xs font-semibold ${card.textColor}`}>
                    {card.title === "Total Vehicles" ? "All Vehicles" : 
                     card.title === "Moving" ? "Active" :
                     card.title === "Parked" ? "Stopped" : "Idle"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Side - Key Statistics */}
      <div className="lg:col-span-3">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 md:p-5 h-full">
          <h3 className="text-base md:text-lg font-semibold text-gray-900 mb-4">Key Statistics</h3>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {statCards.map((card, index) => {
              const Icon = card.icon;
              
              // Extract numeric value for display
              const numericValue = card.value.split(' ')[0];
              const unit = card.value.replace(numericValue, '').trim();

              return (
                <div
                  key={card.title}
                  className={`${card.bgColor} ${card.borderColor} border rounded-lg p-3 hover:shadow-sm transition-all duration-200 hover:scale-105`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <p className="text-xs font-medium text-gray-600 mb-1 line-clamp-2">
                        {card.title}
                      </p>
                      
                      <div className="flex items-center gap-2">
                        {/* Round box for numeric value */}
                        <div className={`w-8 h-8  ${card.iconBg} flex items-center justify-center shadow-sm flex-shrink-0`}>
                          <span className="text-xs font-bold text-gray-900">
                            {numericValue}
                          </span>
                        </div>
                        
                        {unit && (
                          <span className="text-xs text-gray-500 font-medium truncate">
                            {unit}
                          </span>
                        )}
                      </div>
                    </div>
                    
                    {/* Small icon */}
                    <div className={`p-1 rounded-md ${card.iconBg} bg-opacity-50`}>
                      <Icon sx={{ fontSize: 16 }} className={card.textColor} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}