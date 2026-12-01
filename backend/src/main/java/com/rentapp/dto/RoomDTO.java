package com.rentapp.dto;

import com.rentapp.entity.Room;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.List;

public class RoomDTO {

    @Data
    public static class CreateRequest {
        @NotNull(message = "Property ID is required")
        private Long propertyId;

        @NotBlank(message = "Room number is required")
        private String roomNumber;

        @NotNull
        @Min(1)
        private Integer totalBeds;

        private Room.RoomType roomType;
        private String amenities;
        private String description;
        private String photoUrls;
        private String includedItems;
    }

    @Data
    public static class UpdateMediaItemsRequest {
        private String photoUrls;
        private String includedItems;
        private String amenities;
        private String description;
    }

    @Data
    public static class Response {
        private Long id;
        private Long propertyId;
        private String propertyName;
        private String roomNumber;
        private Integer totalBeds;
        private String roomType;
        private String amenities;
        private String description;
        private String photoUrls;
        private String includedItems;
        private List<BedDTO.Response> beds;
    }
}
