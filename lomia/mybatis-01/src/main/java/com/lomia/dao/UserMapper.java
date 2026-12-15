package com.lomia.dao;
import com.lomia.pojo.User;
import java.util.List;

public interface UserMapper {
//    查询所有用户
    List<User> getUserList();
//    根据ID查询用户
    User getUserById(int id);

}
