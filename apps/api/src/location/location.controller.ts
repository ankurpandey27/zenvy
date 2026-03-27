import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import {
  CityLookupQueryDto,
  LocationLookupQueryDto,
  PincodeLookupQueryDto,
  ResolveLocationQueryDto,
} from './dto/location-query.dto';
import { LocationService } from './location.service';

@ApiTags('location')
@Controller('location')
export class LocationController {
  constructor(private readonly locationService: LocationService) {}

  @Get('countries')
  countries() {
    return this.locationService.getCountries();
  }

  @Get('states')
  states(@Query() query: LocationLookupQueryDto) {
    return this.locationService.getStates(query.countryCode);
  }

  @Get('districts')
  districts(@Query() query: LocationLookupQueryDto) {
    return this.locationService.getDistricts(
      query.countryCode,
      query.stateCode,
    );
  }

  @Get('cities')
  cities(@Query() query: CityLookupQueryDto) {
    return this.locationService.getCities(query);
  }

  @Get('pincode/lookup')
  pincodeLookup(@Query() query: PincodeLookupQueryDto) {
    return this.locationService.lookupPincode(query.pincode);
  }

  @Get('resolve')
  resolve(@Query() query: ResolveLocationQueryDto) {
    return this.locationService.resolveLocation(query);
  }
}
