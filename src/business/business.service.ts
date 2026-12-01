import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { CreateBusinessDto } from './dto/create-business.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Business } from './entities/business.entity';
import { Repository } from 'typeorm';
import { Address } from 'src/user/entities/address.entity';
import { Seller } from 'src/seller/entities/seller.entity';
import { Category } from 'src/category/entities/category.entity';
import sharp from 'sharp';
import { Page } from 'src/pages/entities/page.entity';
import { Site } from 'src/site/entities/site.entity';
import { TypeSite } from 'src/site/entities/TypeSite';
import { ConfigService } from '@nestjs/config';
import { StatusPage } from 'src/pages/entities/StatusPage';

import { cpf, cnpj } from 'cpf-cnpj-validator';
import { Product } from 'src/products/entities/product.entity';

@Injectable()
export class BusinessService {
  constructor(
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    @InjectRepository(Address)
    private readonly addressRepository: Repository<Address>,
    @InjectRepository(Seller)
    private readonly sellerRepository: Repository<Seller>,
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(Site)
    private readonly siteRepository: Repository<Site>,
    @InjectRepository(Page)
    private readonly pageRepository: Repository<Page>,
    private readonly configService: ConfigService,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  /** ID do registro de vendedor do usuário (403 se não for vendedor). */
  async sellerIdOfUser(userId: string): Promise<string> {
    const seller = await this.sellerRepository.findOne({
      where: { user: { id: userId } },
    });
    if (!seller) throw new ForbiddenException('Usuário não é vendedor');
    return seller.id;
  }

  async create(createBusinessDto: CreateBusinessDto) {
    if (createBusinessDto.document) {
      const rawDoc = createBusinessDto.document.replace(/\D/g, '');

      const isValid =
        (rawDoc.length === 11 && cpf.isValid(rawDoc)) ||
        (rawDoc.length === 14 && cnpj.isValid(rawDoc));

      if (!isValid) {
        throw new BadRequestException('Documento inválido (CPF/CNPJ).');
      }

      createBusinessDto.document =
        rawDoc.length === 11 ? cpf.format(rawDoc) : cnpj.format(rawDoc);
    }

    const business = this.businessRepository.create(createBusinessDto);
    business.createdAt = new Date();

    if (createBusinessDto.addressId) {
      const address = await this.addressRepository.findOne({
        where: { id: createBusinessDto.addressId },
      });

      if (!address) throw new NotFoundException('Endereço não encontrado');
      business.address = address;
    }

    if (createBusinessDto.sellerId) {
      const seller = await this.sellerRepository.findOne({
        where: { id: createBusinessDto.sellerId },
      });

      if (!seller) throw new NotFoundException('Vendedor não encontrado');
      business.seller = seller;
    }

    const categoriesId = createBusinessDto.categoriesId;
    if (categoriesId && categoriesId.length > 0) {
      const categories: Category[] = [];

      for (const categoryId of categoriesId) {
        const category = await this.categoryRepository.findOne({
          where: { id: categoryId },
        });

        if (!category)
          throw new NotFoundException(
            `Categoria com ID ${categoryId} não encontrada`,
          );

        if (!categories.find((c) => c.id === category.id)) {
          categories.push(category);
        }
      }

      business.categories = categories;
    }

    const savedBusiness = await this.businessRepository.save(business);

    const HOST =
      this.configService.get<string>('HOST') ?? 'http://localhost:3000';

    const site = this.siteRepository.create({
      url: `${HOST}/${savedBusiness.name.toLowerCase().replace(/\s+/g, '-')}`,
      name: savedBusiness.name.toLowerCase().replace(/\s+/g, '-'),
      type: TypeSite.SKETCH,
      business: savedBusiness,
    });

    const savedSite = await this.siteRepository.save(site);

    const homePage = this.pageRepository.create({
      title: 'Home',
      status: StatusPage.SKETCH,
      site: savedSite,
    });

    const savedPage = await this.pageRepository.save(homePage);

    savedSite.index = savedPage;
    savedSite.pages = [savedPage];
    await this.siteRepository.save(savedSite);

    const findedPage = await this.findOne(savedBusiness.id);
    return findedPage;
  }

  async updateLogo(id: string, file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Imagem é obrigatória');
    const business = await this.businessRepository.findOne({ where: { id } });
    if (!business) throw new NotFoundException('Negócio não encontrado');

    const jpegBuffer = await sharp(file.buffer)
      .jpeg({ quality: 80 })
      .toBuffer();

    business.logo = jpegBuffer;
    await this.businessRepository.save(business);

    const result = { ...business } as any;

    result.logoBase64 = business.logo
      ? `data:image/jpeg;base64,${business.logo.toString('base64')}`
      : null;

    delete result.logo;
    return result;
  }

  async updateBanner(id: string, file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Imagem é obrigatória');
    const business = await this.businessRepository.findOne({ where: { id } });
    if (!business) throw new NotFoundException('Negócio não encontrado');

    const jpegBuffer = await sharp(file.buffer)
      .resize({ width: 800 })
      .jpeg({ quality: 80 })
      .toBuffer();

    business.banner = jpegBuffer;
    await this.businessRepository.save(business);

    const result = { ...business } as any;

    result.bannerBase64 = business.banner
      ? `data:image/jpeg;base64,${business.banner.toString('base64')}`
      : null;

    delete result.banner;
    return result;
  }

  async findAll() {
    const businesses = await this.businessRepository.find({
      relations: [
        'seller',
        'seller.user',
        'address',
        'categories',
        'businessReports',
        'businessEvaluations',
        'site',
        'site.index',
      ],
    });

    return businesses.map((b) => {
      if (b.logo) {
        b['logoBase64'] = `data:image/jpeg;base64,${b.logo.toString('base64')}`;
        delete b.logo;
      }
      if (b.banner) {
        b['bannerBase64'] =
          `data:image/jpeg;base64,${b.banner.toString('base64')}`;
        delete b.banner;
      }
      return b;
    });
  }

  async search(filters: {
    categories?: string[];
    gender?: string;
    search?: string;
  }) {
    try {
      const query = this.businessRepository
        .createQueryBuilder('business')
        .leftJoinAndSelect('business.categories', 'category')
        .leftJoinAndSelect('business.address', 'address')
        .leftJoinAndSelect('business.seller', 'seller')
        .leftJoinAndSelect('business.site', 'site')
        .leftJoinAndSelect('site.index', 'index')
        .leftJoinAndSelect('business.businessReports', 'businessReports')
        .leftJoinAndSelect(
          'business.businessEvaluations',
          'businessEvaluations',
        );

      if (filters.search) {
        query.andWhere('business.name ILIKE :search', {
          search: `%${filters.search}%`,
        });
      }

      if (filters.categories && filters.categories.length > 0) {
        query.andWhere('category.id IN (:...categories)', {
          categories: filters.categories,
        });
      }

      if (filters.gender) {
        const genders = Array.isArray(filters.gender)
          ? filters.gender
          : [filters.gender];

        query.andWhere(
          genders
            .map((g, i) => `business.targetGender ILIKE :g${i}`)
            .join(' OR '),
          Object.fromEntries(genders.map((g, i) => [`g${i}`, `%"${g}"%`])),
        );
      }

      const results = await query.getMany();

      return results.map((b) => {
        if (b.logo) {
          b['logoBase64'] =
            `data:image/jpeg;base64,${b.logo.toString('base64')}`;
          delete b.logo;
        }
        if (b.banner) {
          b['bannerBase64'] =
            `data:image/jpeg;base64,${b.banner.toString('base64')}`;
          delete b.banner;
        }
        return b;
      });
    } catch (error) {
      console.error('Erro na busca de negócios:', error);
      throw new BadRequestException(
        'Erro ao buscar negócios com os filtros fornecidos.',
      );
    }
  }

  async findBusinessBySellerId(id: string) {
    const businesses = await this.businessRepository.find({
      relations: [
        'seller',
        'address',
        'categories',
        'businessReports',
        'businessEvaluations',
        'site',
        'site.index',
      ],
      where: { seller: { id: id } },
    });

    return businesses.map((b) => {
      if (b.logo) {
        b['logoBase64'] = `data:image/jpeg;base64,${b.logo.toString('base64')}`;
        delete b.logo;
      }
      if (b.banner) {
        b['bannerBase64'] =
          `data:image/jpeg;base64,${b.banner.toString('base64')}`;
        delete b.banner;
      }
      return b;
    });
  }

  async findOne(id: string) {
    const business = await this.businessRepository.findOne({
      where: { id },
      relations: ['seller', 'address', 'categories', 'site', 'site.index'],
    });

    if (!business) throw new NotFoundException('Negócio não encontrado');

    if (business.logo) {
      business['logoBase64'] =
        `data:image/jpeg;base64,${business.logo.toString('base64')}`;
      delete business.logo;
    }

    if (business.banner) {
      business['bannerBase64'] =
        `data:image/jpeg;base64,${business.banner.toString('base64')}`;
      delete business.banner;
    }

    return business;
  }

  async update(id: string, updateBusinessDto: UpdateBusinessDto) {
    const business = await this.findOne(id);
    if (!business) throw new NotFoundException('Negócio não encontrado');

    if (updateBusinessDto.document) {
      const rawDoc = updateBusinessDto.document.replace(/\D/g, '');

      const isValid =
        (rawDoc.length === 11 && cpf.isValid(rawDoc)) ||
        (rawDoc.length === 14 && cnpj.isValid(rawDoc));

      if (!isValid) {
        throw new BadRequestException('Documento inválido (CPF/CNPJ).');
      }

      updateBusinessDto.document =
        rawDoc.length === 11 ? cpf.format(rawDoc) : cnpj.format(rawDoc);
    }

    if (updateBusinessDto.addressId) {
      const address = await this.addressRepository.findOne({
        where: { id: updateBusinessDto.addressId },
      });
      if (!address) throw new NotFoundException('Endereço não encontrado');
      business.address = address;
    }

    if (updateBusinessDto.categoriesId?.length) {
      const categories: Category[] = [];

      for (const categoryId of updateBusinessDto.categoriesId) {
        const category = await this.categoryRepository.findOne({
          where: { id: categoryId },
        });
        if (!category)
          throw new NotFoundException(
            `Categoria com ID ${categoryId} não encontrada`,
          );

        if (!categories.find((c) => c.id === category.id)) {
          categories.push(category);
        }
      }

      business.categories = categories;
    }

    this.businessRepository.merge(business, updateBusinessDto);
    return this.businessRepository.save(business);
  }

  async remove(id: string) {
    try {
      const business = await this.findOne(id);
      if (!business) throw new NotFoundException('Negócio não encontrado');

      await this.productRepository.delete({ business: { id: id } });
      return await this.businessRepository.delete(id);
    } catch (e) {
      console.log(e);
    }
  }
}
